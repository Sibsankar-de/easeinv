import ExcelJS from "exceljs";
import { Response } from "express";
import { prisma } from "../lib/prisma";
import { ApiError } from "../utils/apiErrorHandler";
import { StatusCodes } from "http-status-codes";
import { generateGTIN } from "../utils/gtin-generator";
import { productLimits } from "../constants/limits.constants";
import { paginate } from "../utils/paginate";
import {
  ProductCreateUpdateDTO,
  ProductExportQueryDTO,
  ProductExtraData,
  ProductSeoDto,
  ProductVariantDto,
} from "../schemas/product.schema";

import {
  productSummaryInclude,
  toProductDto,
  toProductImageDto,
  toProductSummaryDto,
} from "../dto/product.dto";
import { toCategoryDto } from "../dto/category.dto";
import { collectionRefSelect, toCollectionRefDto } from "../dto/collection.dto";
import { generateUniqueSlug } from "../utils/slug-utils";
import { uuidSchema } from "../schemas/base.schema";
import {
  prismaTransaction,
  TransactionClient,
} from "../utils/transactionHandler";
import {
  Product,
  ProductStockStatus,
  Store,
  User,
  Prisma,
} from "@prisma/client";

import * as transactionalEmailService from "./transactionalEmail.service";
import * as transactionalNotification from "./transactionalNotification.service";
import { clientPages } from "../constants/client.constant";
import {
  productExtraDataConverter,
  productSeoConverter,
} from "../converters/product.converter";
import { publishElasticsearchJob } from "./elasticsearchPublisher.service";
import { indexProduct } from "./elasticsearch.service";

export const getProducts = async (params: {
  storeId: string;
  page: number;
  limit: number;
  query: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
  categoryId?: string;
  collectionId?: string;
}) => {
  const {
    storeId,
    page,
    limit,
    query,
    sortBy,
    sortOrder,
    categoryId,
    collectionId,
  } = params;

  const where: any = { storeId };
  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { sku: { contains: query, mode: "insensitive" } },
      { gtin: { contains: query, mode: "insensitive" } },
    ];
  }
  if (categoryId) {
    where.categories = { some: { categoryId } };
  }
  if (collectionId) {
    where.collections = { some: { collectionId } };
  }

  const result = await paginate(
    prisma.product,
    where,
    { [sortBy]: sortOrder },
    { page, limit },
    productSummaryInclude,
  );

  return {
    ...result,
    docs: result.docs.map(toProductSummaryDto),
  };
};

export const generateUniqueProductSlug = async (
  storeId: string,
  title: string,
  excludeProductId?: string,
  tx: TransactionClient = prisma,
): Promise<string> =>
  generateUniqueSlug(
    title,
    async (candidate) => {
      const existing = await tx.product.findFirst({
        where: {
          storeId,
          slug: candidate,
          ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
        },
        select: { id: true },
      });
      return Boolean(existing);
    },
    "product",
  );

const stripMarkdownText = (value?: string | null) =>
  (value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[#*_~`>\-[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const resolveProductSeo = (
  productData: ProductCreateUpdateDTO,
  existingProduct?: Product,
): ProductSeoDto => {
  if (productData.seo === undefined && existingProduct) {
    return productSeoConverter(existingProduct.seo);
  }

  const incoming = productData.seo;
  const fallbackDesc =
    productData.shortDescription?.trim() ||
    stripMarkdownText(productData.description).slice(0, 160);

  return {
    title: incoming?.title?.trim() || productData.name.trim(),
    description: incoming?.description?.trim() || fallbackDesc,
    keywords: (incoming?.keywords ?? []).map((k) => k.trim()).filter(Boolean),
  };
};

const buildProductSavePayload = (
  productData: ProductCreateUpdateDTO,
  slug: string,
  existingProduct?: Product,
) => {
  const {
    name,
    sku,
    gtin,
    barcodeType,
    shortDescription,
    description,
    buyingPricePerQuantity,
    mrp,
    trackInventory,
    totalStock,
    alertThreshold,
    emailAlert,
    deliverToAllLocations,
    stockUnit,
    unitGroups,
    pricePerQuantity,
    variantOptions,
    variants,
  } = productData;

  const isTracked = trackInventory ?? false;
  const hasVariants = (variants?.length ?? 0) > 0;
  const effectiveTotalStock =
    isTracked && hasVariants
      ? variants!.reduce((sum, v) => sum + (v.stock ?? 0), 0)
      : (totalStock ?? 0);

  let extraData: ProductExtraData = productExtraDataConverter(
    existingProduct ? existingProduct.extraData : {},
  );

  if (isTracked) {
    if (!existingProduct && effectiveTotalStock) {
      extraData = {
        ...extraData,
        lastStockAmount: effectiveTotalStock,
        lastStockAddedAt: new Date(),
      };
    } else if (
      existingProduct &&
      existingProduct.totalStock !== effectiveTotalStock
    ) {
      extraData = {
        ...extraData,
        lastStockAmount: existingProduct.totalStock,
        lastStockAddedAt: new Date(),
      };
    }
  }

  return {
    name,
    slug,
    sku,
    gtin: gtin || (existingProduct ? existingProduct.gtin : generateGTIN()),
    barcodeType: barcodeType ?? existingProduct?.barcodeType ?? "GTIN",
    shortDescription: shortDescription || null,
    description,
    buyingPricePerQuantity,
    mrp,
    trackInventory: isTracked,
    totalStock: effectiveTotalStock,
    alertThreshold: alertThreshold ?? 0,
    emailAlert: emailAlert ?? false,
    deliverToAllLocations:
      deliverToAllLocations ?? existingProduct?.deliverToAllLocations ?? false,
    stockStatus: isTracked
      ? getProductStockStatus(effectiveTotalStock, alertThreshold)
      : ProductStockStatus.AVAILABLE,
    stockUnit,
    unitGroups: (unitGroups ?? []) as Prisma.InputJsonValue,
    pricePerQuantity: pricePerQuantity as Prisma.InputJsonValue,
    variantOptions: (variantOptions ?? []) as Prisma.InputJsonValue,
    seo: resolveProductSeo(
      productData,
      existingProduct,
    ) as Prisma.InputJsonValue,
    extraData: extraData as Prisma.InputJsonValue,
  };
};

const toVariantWriteData = (v: ProductVariantDto & { sortOrder: number }) => ({
  title: v.title,
  options: v.options as Prisma.InputJsonValue,
  sku: v.sku || null,
  gtin: v.gtin || null,
  price: v.price,
  stock: v.stock ?? 0,
  imageId: v.imageId || null,
  sortOrder: v.sortOrder,
});

export const syncProductVariants = async (
  productId: string,
  variants: ProductVariantDto[] = [],
  tx: TransactionClient = prisma,
) => {
  const existingVariants = await tx.productVariant.findMany({
    where: { productId },
    select: { id: true },
  });

  if (existingVariants.length === 0 && variants.length === 0) {
    return;
  }

  const existingIds = new Set(existingVariants.map((v) => v.id));
  const indexedVariants = variants.map((v, idx) => ({
    ...v,
    sortOrder: v.sortOrder ?? idx,
  }));

  const toUpdate = indexedVariants.filter((v) => v.id && existingIds.has(v.id));
  const toCreate = indexedVariants.filter(
    (v) => !v.id || !existingIds.has(v.id),
  );
  const keepIds = new Set(toUpdate.map((v) => v.id!));
  const toDeleteIds = existingVariants
    .filter((v) => !keepIds.has(v.id))
    .map((v) => v.id);

  if (toDeleteIds.length > 0) {
    await tx.productVariant.deleteMany({
      where: { productId, id: { in: toDeleteIds } },
    });
  }

  if (toUpdate.length > 0) {
    await Promise.all(
      toUpdate.map((v) =>
        tx.productVariant.update({
          where: { id: v.id },
          data: toVariantWriteData(v),
        }),
      ),
    );
  }

  if (toCreate.length > 0) {
    await tx.productVariant.createMany({
      data: toCreate.map((v) => ({
        productId,
        ...toVariantWriteData(v),
      })),
    });
  }
};

export const addOrRemoveProductShippingProfiles = async (
  productId: string,
  storeId: string,
  shippingProfileIds: string[],
  tx: TransactionClient = prisma,
) => {
  const validProfiles =
    shippingProfileIds.length > 0
      ? await tx.shippingProfile.findMany({
          where: { storeId, id: { in: shippingProfileIds } },
          select: { id: true },
        })
      : [];
  const validIds = validProfiles.map((p) => p.id);

  const existing = await tx.shippingProduct.findMany({
    where: { productId },
    select: { shippingProfileId: true },
  });
  const existingIds = existing.map((e) => e.shippingProfileId);

  const toAdd = validIds.filter((id) => !existingIds.includes(id));
  const toRemove = existingIds.filter((id) => !validIds.includes(id));

  if (toAdd.length > 0) {
    await tx.shippingProduct.createMany({
      data: toAdd.map((shippingProfileId) => ({
        shippingProfileId,
        productId,
      })),
      skipDuplicates: true,
    });
  }

  if (toRemove.length > 0) {
    await tx.shippingProduct.deleteMany({
      where: {
        productId,
        shippingProfileId: { in: toRemove },
      },
    });
  }
};

const syncProductRelationsAndIndex = async (
  productId: string,
  storeId: string,
  productData: ProductCreateUpdateDTO,
  tx: TransactionClient,
) => {
  const { categoryIds, collectionIds, imageIds, variants, shippingProfileIds } =
    productData;

  if (categoryIds && categoryIds.length > 0) {
    await addOrRemoveProductCategories(productId, categoryIds, tx);
  }

  if (collectionIds !== undefined) {
    await addOrRemoveProductCollections(productId, storeId, collectionIds, tx);
  }

  if (imageIds && Array.isArray(imageIds) && imageIds.length > 0) {
    await addOrRemoveProductImages(productId, imageIds, tx);
  }

  if (shippingProfileIds !== undefined) {
    await addOrRemoveProductShippingProfiles(
      productId,
      storeId,
      shippingProfileIds,
      tx,
    );
  }

  await syncProductVariants(productId, variants ?? [], tx);

  const populated = await getPopulatedProductById(productId, tx);

  indexProduct(populated);

  return populated;
};

export const createProduct = async (
  userId: string,
  storeId: string,
  productData: ProductCreateUpdateDTO,
) =>
  prismaTransaction(async (tx) => {
    await ensureUniqueSKU(storeId, productData.sku, undefined, tx);
    const slug = await generateUniqueProductSlug(
      storeId,
      productData.name,
      undefined,
      tx,
    );

    const payload = buildProductSavePayload(productData, slug);

    const product = await tx.product.create({
      data: {
        userId,
        storeId,
        ...payload,
      },
    });

    return syncProductRelationsAndIndex(product.id, storeId, productData, tx);
  });

export const updateProduct = async (
  productId: string,
  productData: ProductCreateUpdateDTO,
) =>
  prismaTransaction(async (tx) => {
    if (!productData.gtin) {
      throw new ApiError(StatusCodes.BAD_REQUEST, "Gtin isrequired.");
    }

    const product = await tx.product.findFirst({ where: { id: productId } });
    if (!product) {
      throw new ApiError(StatusCodes.BAD_REQUEST, "Product not found.");
    }

    await ensureUniqueSKU(product.storeId, productData.sku, productId, tx);

    const titleChanged = product.name.trim() !== productData.name.trim();
    const slug =
      titleChanged || !product.slug
        ? await generateUniqueProductSlug(
            product.storeId,
            productData.name,
            productId,
            tx,
          )
        : product.slug;

    const payload = buildProductSavePayload(productData, slug, product);

    await tx.product.update({
      where: { id: productId },
      data: payload,
    });

    return syncProductRelationsAndIndex(
      productId,
      product.storeId,
      productData,
      tx,
    );
  });

export const getProductById = async (productId: string) => {
  return getPopulatedProductById(productId);
};

export const deleteProduct = async (productId: string) => {
  const product = await prisma.product.findFirst({ where: { id: productId } });

  // Related fields are cascade via relation
  await prisma.product.delete({ where: { id: productId } });

  if (product) {
    void publishElasticsearchJob({
      action: "delete",
      entity: "product",
      id: productId,
      storeId: product.storeId,
    });
  }

  return { productId };
};

export const ensureUniqueSKU = async (
  storeId: string,
  sku: string,
  excludeProductId?: string,
  tx: TransactionClient = prisma,
) => {
  const existingProduct = await tx.product.findFirst({
    where: {
      storeId,
      sku,
      ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
    },
  });

  if (existingProduct) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Product with this SKU already exists",
    );
  }
};

export const getProductStockStatus = (
  totalStock: number,
  threshold: number,
): ProductStockStatus => {
  if (totalStock <= 0) return ProductStockStatus.OUT_OF_STOCK;
  if (totalStock <= threshold) return ProductStockStatus.LOW_STOCK;
  return ProductStockStatus.AVAILABLE;
};

export const addOrRemoveProductCategories = async (
  productId: string,
  categoryIds: string[],
  tx: TransactionClient = prisma,
) => {
  const existingCategories = await tx.productCategory.findMany({
    where: { productId },
  });
  const existingCategoryIds = existingCategories.map((c) => c.categoryId);

  const categoriesToAdd = categoryIds.filter(
    (c) => !existingCategoryIds.includes(c),
  );
  const categoriesToRemove = existingCategoryIds.filter(
    (c) => !categoryIds.includes(c),
  );

  // create required categories
  if (categoriesToAdd.length > 0) {
    await tx.productCategory.createMany({
      data: categoriesToAdd.map((categoryId) => ({
        productId,
        categoryId,
      })),
    });
  }

  // delete categories
  if (categoriesToRemove.length > 0) {
    await tx.productCategory.deleteMany({
      where: {
        productId,
        categoryId: { in: categoriesToRemove },
      },
    });
  }
};

export const addOrRemoveProductCollections = async (
  productId: string,
  storeId: string,
  collectionIds: string[],
  tx: TransactionClient = prisma,
) => {
  const validCollections =
    collectionIds.length > 0
      ? await tx.collection.findMany({
          where: { storeId, id: { in: collectionIds } },
          select: { id: true },
        })
      : [];
  const validIds = validCollections.map((c) => c.id);

  const existing = await tx.productCollection.findMany({
    where: { productId },
    select: { collectionId: true },
  });
  const existingIds = existing.map((e) => e.collectionId);

  const toAdd = validIds.filter((id) => !existingIds.includes(id));
  const toRemove = existingIds.filter((id) => !validIds.includes(id));

  if (toAdd.length > 0) {
    await tx.productCollection.createMany({
      data: toAdd.map((collectionId) => ({ productId, collectionId })),
      skipDuplicates: true,
    });
  }

  if (toRemove.length > 0) {
    await tx.productCollection.deleteMany({
      where: {
        productId,
        collectionId: { in: toRemove },
      },
    });
  }
};

export const addOrRemoveProductImages = async (
  productId: string,
  imageIds: string[],
  tx: TransactionClient = prisma,
) => {
  if (imageIds.length > productLimits.MAX_IMAGES) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      `You can add maximum ${productLimits.MAX_IMAGES} images to a product.`,
    );
  }

  const existingImages = await tx.productImage.findMany({
    where: { productId },
  });
  const existingImageIds = existingImages.map((img) => img.imageId);

  const imagesToRemove = existingImageIds.filter(
    (id) => !imageIds.includes(id),
  );
  const imagesToAdd = imageIds.filter((id) => !existingImageIds.includes(id));

  if (imagesToRemove.length > 0) {
    await tx.productImage.deleteMany({
      where: { productId, imageId: { in: imagesToRemove } },
    });
  }

  if (imagesToAdd.length > 0) {
    await tx.productImage.createMany({
      data: imagesToAdd.map((imageId) => ({
        productId,
        imageId,
        priority: imageIds.indexOf(imageId) + 1,
      })),
    });
  }

  const keptImages = imageIds.filter((id) => existingImageIds.includes(id));
  if (keptImages.length > 0) {
    await Promise.all(
      keptImages.map((imageId) =>
        tx.productImage.updateMany({
          where: { productId, imageId },
          data: { priority: imageIds.indexOf(imageId) + 1 },
        }),
      ),
    );
  }

  // Update thumbnail
  if (imageIds.length > 0) {
    const thumbnailImageId = imageIds[0];
    await tx.product.update({
      where: { id: productId },
      data: { thumbnailImageId },
    });
  } else {
    await tx.product.update({
      where: { id: productId },
      data: { thumbnailImageId: null },
    });
  }
};

export const getProductImages = async (
  productId: string,
  tx: TransactionClient = prisma,
) => {
  const images = await tx.productImage.findMany({
    where: { productId },
    orderBy: { priority: "asc" },
    select: {
      id: true,
      priority: true,
      imageId: true,
      image: {
        select: {
          url: true,
          name: true,
        },
      },
    },
  });

  return images.map(toProductImageDto);
};

const assertProductInStore = async (
  storeId: string,
  productId: string,
  tx: TransactionClient = prisma,
) => {
  const product = await tx.product.findFirst({
    where: { id: productId, storeId },
    select: { id: true },
  });
  if (!product) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }
};

export const syncProductCategories = async (
  storeId: string,
  productId: string,
  categoryIds: string[],
) =>
  prismaTransaction(async (tx) => {
    await assertProductInStore(storeId, productId, tx);

    const uniqueCategoryIds = Array.from(new Set(categoryIds));
    if (uniqueCategoryIds.length > 0) {
      const storeCategories = await tx.category.findMany({
        where: { storeId, id: { in: uniqueCategoryIds } },
        select: { id: true },
      });
      if (storeCategories.length !== uniqueCategoryIds.length) {
        throw new ApiError(
          StatusCodes.BAD_REQUEST,
          "One or more selected categories were not found in this store.",
        );
      }
    }

    await addOrRemoveProductCategories(productId, uniqueCategoryIds, tx);

    const rows = await tx.productCategory.findMany({
      where: { productId },
      select: { category: true },
    });
    return rows.map((row) => toCategoryDto(row.category));
  });

export const syncProductCollections = async (
  storeId: string,
  productId: string,
  collectionIds: string[],
) =>
  prismaTransaction(async (tx) => {
    await assertProductInStore(storeId, productId, tx);

    const uniqueCollectionIds = Array.from(new Set(collectionIds));
    if (uniqueCollectionIds.length > 0) {
      const storeCollections = await tx.collection.findMany({
        where: { storeId, id: { in: uniqueCollectionIds } },
        select: { id: true },
      });
      if (storeCollections.length !== uniqueCollectionIds.length) {
        throw new ApiError(
          StatusCodes.BAD_REQUEST,
          "One or more selected collections were not found in this store.",
        );
      }
    }

    await addOrRemoveProductCollections(
      productId,
      storeId,
      uniqueCollectionIds,
      tx,
    );

    const rows = await tx.productCollection.findMany({
      where: { productId },
      select: { collection: { select: collectionRefSelect } },
    });
    return rows.map((row) => toCollectionRefDto(row.collection));
  });

export const syncProductImages = async (
  storeId: string,
  productId: string,
  imageIds: string[],
) =>
  prismaTransaction(async (tx) => {
    await assertProductInStore(storeId, productId, tx);

    const uniqueImageIds = Array.from(new Set(imageIds));

    if (uniqueImageIds.length > 0) {
      const storeImages = await tx.galleryImage.findMany({
        where: { storeId, id: { in: uniqueImageIds } },
        select: { id: true },
      });
      if (storeImages.length !== uniqueImageIds.length) {
        throw new ApiError(
          StatusCodes.BAD_REQUEST,
          "One or more selected images were not found in this store.",
        );
      }
    }

    await addOrRemoveProductImages(productId, uniqueImageIds, tx);

    return getProductImages(productId, tx);
  });

const productDetailInclude = {
  categories: {
    include: {
      category: true,
    },
  },
  collections: {
    select: {
      collection: {
        select: collectionRefSelect,
      },
    },
  },
  images: {
    include: {
      image: true,
    },
  },
  variants: {
    orderBy: { sortOrder: "asc" as const },
    include: {
      image: true,
    },
  },
  shippingProfiles: {
    include: {
      shippingProfile: true,
    },
  },
};

export const getPopulatedProductById = async (
  productId: string,
  tx: TransactionClient = prisma,
) => {
  const product = await tx.product.findUnique({
    where: { id: productId },
    include: productDetailInclude,
  });

  if (!product) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }
  const categories = product.categories.map((pc) => pc.category);
  const collections = product.collections.map((pc) => pc.collection);

  return toProductDto(
    product,
    categories,
    product.images,
    product.variants,
    product.shippingProfiles,
    collections,
  );
};

export const getPopulatedProductBySlugOrId = async (
  identifier: string,
  storeId?: string,
  tx: TransactionClient = prisma,
) => {
  const storeFilter = storeId ? { storeId } : {};
  const isUuid = uuidSchema.safeParse(identifier).success;

  let product = isUuid
    ? await tx.product.findFirst({
        where: { id: identifier, ...storeFilter },
        include: productDetailInclude,
      })
    : null;

  if (!product) {
    product = await tx.product.findFirst({
      where: { slug: identifier, ...storeFilter },
      include: productDetailInclude,
    });
  }

  if (!product) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }

  const categories = product.categories.map((pc) => pc.category);
  const collections = product.collections.map((pc) => pc.collection);

  return toProductDto(
    product,
    categories,
    product.images,
    product.variants,
    product.shippingProfiles,
    collections,
  );
};

export const rearrangeProductImages = async (
  productId: string,
  imagePriorities: Record<string, number>,
) =>
  prismaTransaction(async (tx) => {
    if (!imagePriorities || typeof imagePriorities !== "object") {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        "Image priorities map is required.",
      );
    }

    await Promise.all(
      Object.entries(imagePriorities).map(([imageId, priority]) =>
        tx.productImage.updateMany({
          where: { productId, imageId },
          data: { priority: Number(priority) },
        }),
      ),
    );

    // Set thumbnail to priority=1 image
    const thumbnailImageId = Object.keys(imagePriorities).find(
      (key) => imagePriorities[key] === 1,
    );
    if (thumbnailImageId) {
      await tx.product.update({
        where: { id: productId },
        data: { thumbnailImageId },
      });
    }

    return getProductImages(productId, tx);
  });

export const searchProducts = async (storeId: string, query: string) => {
  if (!storeId) {
    throw new ApiError(StatusCodes.BAD_REQUEST, "storeId is required");
  }

  const term = decodeURIComponent(query);

  const results = await prisma.product.findMany({
    where: {
      storeId,
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { sku: { contains: term, mode: "insensitive" } },
        { gtin: { contains: term, mode: "insensitive" } },
      ],
    },
    take: 10,
    include: productSummaryInclude,
  });

  // Apply search score sorting in-memory
  const scored = results
    .map((p) => {
      const lower = term.toLowerCase();
      let score = 0;
      if (p.gtin?.toLowerCase().startsWith(lower)) score += 100;
      if (p.sku?.toLowerCase().startsWith(lower)) score += 50;
      if (p.name?.toLowerCase().startsWith(lower)) score += 10;
      return { ...p, searchScore: score };
    })
    .sort(
      (a, b) => b.searchScore - a.searchScore || a.name.localeCompare(b.name),
    );

  return scored.map(toProductSummaryDto);
};

export const updateInventoryStock = async (
  productId: string,
  quantity: number,
  store: Store,
  tx: TransactionClient,
  variantId?: string | null,
) => {
  let product = await tx.product.findFirst({
    where: {
      id: productId,
    },
    include: {
      user: true,
    },
  });

  if (!product || !product.trackInventory) {
    return product;
  }

  if (variantId) {
    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, productId },
      select: { id: true, stock: true },
    });
    if (variant && variant.stock > 0) {
      await tx.productVariant.update({
        where: { id: variant.id },
        data: { stock: Math.max(variant.stock - quantity, 0) },
      });
    }
  }

  if (product.totalStock > 0) {
    const newStock = Math.max(product.totalStock - quantity, 0);
    product = await tx.product.update({
      where: {
        id: productId,
      },
      data: {
        totalStock: newStock,
        stockStatus: getProductStockStatus(newStock, product.alertThreshold),
      },
      include: { user: true },
    });
  }

  // send in-app stock alert
  if (product.totalStock <= product.alertThreshold) {
    sendInventoryInAppStockAlert(product, store);
  }

  return product;
};

export const sendInventoryInAppStockAlert = (
  product: Product & {
    user: User;
  },
  store: Store,
) => {
  if (product.totalStock > product.alertThreshold) return;

  // Send in-app notification (always, regardless of emailAlert setting)
  if (product.totalStock <= 0) {
    transactionalNotification.notifyStockOut(product.user, product, store);
  } else {
    transactionalNotification.notifyStockLow(product.user, product, store);
  }
};

export const sendInventoryStockAlert = (
  product: Product & {
    user: User;
  },
  store: Store,
) => {
  if (product.totalStock > product.alertThreshold) return;

  // Send in-app notification
  sendInventoryInAppStockAlert(product, store);

  // send email (only if emailAlert is enabled for this product)
  if (product.emailAlert) {
    const inventoryLink = clientPages.constructProductEditPageUrl(
      store.id,
      product.id,
    );
    transactionalEmailService.sendStockAlertEmail(
      product.user,
      store,
      product,
      inventoryLink,
    );
  }
};

export const sendBatchInventoryStockAlert = (
  user: User,
  store: Store,
  products: Product[],
) => {
  const eligibleProducts = products.filter(
    (p) => p.emailAlert && p.totalStock <= p.alertThreshold,
  );

  if (eligibleProducts.length === 0) return;

  const items = eligibleProducts.map((product) => ({
    productId: product.id,
    productName: product.name,
    productSku: product.sku,
    currentStock: product.totalStock,
    stockUnit: product.stockUnit,
    threshold: product.alertThreshold,
    inventoryLink: clientPages.constructProductEditPageUrl(
      store.id,
      product.id,
    ),
  }));

  transactionalEmailService.sendBatchStockAlertEmail(user, store, items);
};

export const sendBatchStockAlertsForProducts = (
  updatedProducts: Array<(Product & { user: User }) | null>,
  store: Store,
) => {
  // Collect unique products eligible for stock email alert
  const eligibleProductMap = new Map<string, Product & { user: User }>();

  for (const product of updatedProducts) {
    if (
      product &&
      product.emailAlert &&
      product.totalStock <= product.alertThreshold
    ) {
      eligibleProductMap.set(product.id, product);
    }
  }

  if (eligibleProductMap.size === 0) return;

  // Group eligible products by recipient user
  const userProductsMap = new Map<
    string,
    { user: User; products: Product[] }
  >();

  for (const product of eligibleProductMap.values()) {
    const user = product.user;
    if (!userProductsMap.has(user.id)) {
      userProductsMap.set(user.id, { user, products: [] });
    }
    userProductsMap.get(user.id)!.products.push(product);
  }

  for (const { user, products } of userProductsMap.values()) {
    sendBatchInventoryStockAlert(user, store, products);
  }
};

export const processInvoiceStockUpdates = async (
  billItems: Array<{
    productId: string;
    netQuantity: number;
    variantId?: string | null;
  }>,
  store: Store,
  tx: TransactionClient,
) => {
  const updatedProducts = await Promise.all(
    billItems.map((item) =>
      updateInventoryStock(
        item.productId,
        item.netQuantity,
        store,
        tx,
        item.variantId,
      ),
    ),
  );

  sendBatchStockAlertsForProducts(updatedProducts, store);

  return updatedProducts;
};

export const exportProductsStream = async (
  storeId: string,
  params: ProductExportQueryDTO,
  res: Response,
) => {
  const { format, query, categoryId, stockStatus, sortBy, sortOrder } = params;

  const where: Prisma.ProductWhereInput = { storeId };

  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { sku: { contains: query, mode: "insensitive" } },
      { gtin: { contains: query, mode: "insensitive" } },
    ];
  }

  if (categoryId) {
    where.categories = { some: { categoryId } };
  }

  if (stockStatus) {
    where.stockStatus = stockStatus;
  }

  const products = await prisma.product.findMany({
    where,
    orderBy: { [sortBy]: sortOrder },
    include: {
      categories: {
        include: { category: true },
      },
    },
  });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Products");

  worksheet.columns = [
    { header: "ID", key: "id", width: 36 },
    { header: "Product Name", key: "name", width: 30 },
    { header: "SKU", key: "sku", width: 18 },
    { header: "GTIN / Barcode", key: "gtin", width: 18 },
    { header: "Categories", key: "categories", width: 25 },
    { header: "Stock Status", key: "stockStatus", width: 15 },
    { header: "Total Stock", key: "totalStock", width: 12 },
    { header: "Stock Unit", key: "stockUnit", width: 12 },
    { header: "Buying Price", key: "buyingPrice", width: 15 },
    { header: "MRP", key: "mrp", width: 15 },
    { header: "Track Inventory", key: "trackInventory", width: 15 },
    { header: "Alert Threshold", key: "alertThreshold", width: 15 },
    { header: "Email Alert", key: "emailAlert", width: 12 },
    { header: "Description", key: "description", width: 35 },
    { header: "Created At", key: "createdAt", width: 22 },
  ];

  // Bold headers
  worksheet.getRow(1).font = { bold: true };

  products.forEach((p) => {
    const categoryNames = p.categories.map((c) => c.category.name).join(", ");

    worksheet.addRow({
      id: p.id,
      name: p.name,
      sku: p.sku,
      gtin: p.gtin || "",
      categories: categoryNames,
      stockStatus: p.stockStatus,
      totalStock: p.totalStock,
      stockUnit: p.stockUnit,
      buyingPrice: p.buyingPricePerQuantity,
      mrp: p.mrp ?? "",
      trackInventory: p.trackInventory ? "Yes" : "No",
      alertThreshold: p.alertThreshold,
      emailAlert: p.emailAlert ? "Yes" : "No",
      description: p.description || "",
      createdAt: p.createdAt.toISOString(),
    });
  });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  if (format === "xlsx") {
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="products_${storeId}_${timestamp}.xlsx"`,
    );
    await workbook.xlsx.write(res);
  } else {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="products_${storeId}_${timestamp}.csv"`,
    );
    await workbook.csv.write(res);
  }
};
