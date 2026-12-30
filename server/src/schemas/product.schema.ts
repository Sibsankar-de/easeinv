import { z } from "zod";
import { productLimits } from "../constants/limits.constants";

export const pricePerQuantityItemSchema = z.object({
  id: z.number().default(1),
  price: z.number().min(0, "Price must be non-negative"),
  quantity: z.number().min(0, "Quantity must be non-negative"),
  unit: z.string("Breakdown unit is required"),
  profitMargin: z.number().optional().default(0),
});

export const unitGroupSchema = z.object({
  id: z.number().default(1),
  name: z.string("Group name is required"),
  unit: z.string("Group unit is required."),
  multiplier: z.number("Unit multiplier must be a positive number."),
});

export const variantOptionSchema = z.object({
  name: z.string().trim().min(1, "Option name is required"),
  values: z
    .array(z.string().trim().min(1, "Option value cannot be empty"))
    .min(1, "Each option must have at least one value"),
});

export const productVariantSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1, "Variant title is required"),
  options: z.record(z.string(), z.string()),
  sku: z.string().trim().optional().nullable(),
  gtin: z.string().trim().optional().nullable(),
  price: z.number().min(0, "Variant price must be non-negative"),
  stock: z.number().min(0, "Variant stock must be non-negative").default(0),
  imageId: z.uuid().optional().nullable(),
  sortOrder: z.number().int().nonnegative().optional().default(0),
});

export const barcodeTypeEnum = z.enum(["GTIN", "UPC", "EAN", "BARCODE"]);

export const productSeoSchema = z.object({
  title: z
    .string()
    .trim()
    .max(160, "SEO title must be at most 160 characters")
    .optional()
    .default(""),
  description: z
    .string()
    .trim()
    .max(320, "SEO description must be at most 320 characters")
    .optional()
    .default(""),
  keywords: z.array(z.string().trim().min(1)).optional().default([]),
});

export const productCreateUpdateSchema = z
  .object({
    storeId: z.string().trim().min(1, "Store ID is required"),
    name: z.string().trim().min(1, "Product name is required"),
    sku: z.string().trim().min(1, "SKU is required"),
    gtin: z.string().trim().optional(),
    barcodeType: barcodeTypeEnum.optional().default("GTIN"),
    shortDescription: z
      .string()
      .trim()
      .max(255, "Short description must be at most 255 characters")
      .optional()
      .nullable(),
    description: z.string().trim().optional(),
    buyingPricePerQuantity: z
      .number()
      .min(0, "Buying price must be non-negative"),
    mrp: z.number().min(0, "MRP must be non-negative").optional().nullable(),
    trackInventory: z.boolean().optional().default(false),
    totalStock: z.number().optional().default(0),
    alertThreshold: z
      .number()
      .nonnegative("Alert threshold must be non-negative")
      .optional()
      .default(0),
    emailAlert: z.boolean().optional().default(false),
    deliverToAllLocations: z.boolean().optional().default(false),
    stockUnit: z.string().trim().min(1, "Stock unit is required"),
    pricePerQuantity: z
      .array(pricePerQuantityItemSchema)
      .min(1, "Price per quantity is required"),
    unitGroups: z.array(unitGroupSchema).default([]).optional(),
    variantOptions: z
      .array(variantOptionSchema)
      .max(
        productLimits.MAX_VARIANT_OPTIONS,
        `Maximum ${productLimits.MAX_VARIANT_OPTIONS} variants can be added`,
      )
      .default([])
      .optional(),
    variants: z.array(productVariantSchema).default([]).optional(),
    seo: productSeoSchema.optional(),
    categoryIds: z.array(z.uuid()).default([]).optional(),
    collectionIds: z.array(z.uuid()).optional(),
    imageIds: z.array(z.uuid()).default([]).optional(),
    shippingProfileIds: z.array(z.uuid()).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.trackInventory &&
      (data.totalStock === undefined || data.totalStock === null)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Total stock is required when inventory tracking is enabled",
        path: ["totalStock"],
      });
    }

    const options = data.variantOptions ?? [];
    const variants = data.variants ?? [];

    const seenNames = new Set<string>();
    for (const opt of options) {
      const lowerName = opt.name.toLowerCase();
      if (seenNames.has(lowerName)) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate variant option "${opt.name}"`,
          path: ["variantOptions"],
        });
      }
      seenNames.add(lowerName);

      const seenValues = new Set<string>();
      for (const val of opt.values) {
        const lowerVal = val.toLowerCase();
        if (seenValues.has(lowerVal)) {
          ctx.addIssue({
            code: "custom",
            message: `Duplicate value "${val}" in option "${opt.name}"`,
            path: ["variantOptions"],
          });
        }
        seenValues.add(lowerVal);
      }
    }

    if (options.length > 0 && variants.length === 0) {
      ctx.addIssue({
        code: "custom",
        message:
          "At least one product variant is required when options are defined",
        path: ["variants"],
      });
    }

    if (variants.length > 0 && options.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Variant options are required when variants are provided",
        path: ["variantOptions"],
      });
    }
  });

export const rearrangeImagesSchema = z.object({
  imagePriorities: z.record(z.string(), z.number()),
});

export const syncProductImagesSchema = z.object({
  imageIds: z
    .array(z.uuid("Invalid image ID"))
    .max(
      productLimits.MAX_IMAGES,
      `You can add maximum ${productLimits.MAX_IMAGES} images to a product.`,
    ),
});

export const syncProductCategoriesSchema = z.object({
  categoryIds: z.array(z.uuid("Invalid category ID")),
});

export const syncProductCollectionsSchema = z.object({
  collectionIds: z.array(z.uuid("Invalid collection ID")),
});

export const productExtraDataSchema = z.object({
  lastStockAddedAt: z.coerce.date().nullable().default(null),
  lastStockAmount: z.number().default(0),
});

export type PricePerQuantityDto = z.infer<typeof pricePerQuantityItemSchema>;
export type UnitGroupDto = z.infer<typeof unitGroupSchema>;
/** Sorting by a private field, such as the buying price, would reveal its order. */
export const externalProductSortSchema = z
  .enum([
    "createdAt",
    "updatedAt",
    "name",
    "sku",
    "mrp",
    "averageRating",
    "reviewCount",
  ])
  .default("createdAt");

export type VariantOptionDto = z.infer<typeof variantOptionSchema>;
export type ProductVariantDto = z.infer<typeof productVariantSchema>;
export type ProductSeoDto = z.infer<typeof productSeoSchema>;
export type ProductCreateUpdateDTO = z.infer<typeof productCreateUpdateSchema>;
export type RearrangeImagesDTO = z.infer<typeof rearrangeImagesSchema>;

export type ProductExtraData = z.infer<typeof productExtraDataSchema>;

export const productExportQuerySchema = z.object({
  format: z.enum(["csv", "xlsx"]).default("csv"),
  query: z.string().optional().default(""),
  categoryId: z.string().optional(),
  stockStatus: z.enum(["AVAILABLE", "LOW_STOCK", "OUT_OF_STOCK"]).optional(),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type ProductExportQueryDTO = z.infer<typeof productExportQuerySchema>;
