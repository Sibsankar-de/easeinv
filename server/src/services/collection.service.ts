import { Prisma } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { prisma } from "../lib/prisma";
import { ApiError } from "../utils/apiErrorHandler";
import { paginate } from "../utils/paginate";
import { generateUniqueSlug } from "../utils/slug-utils";
import { uuidSchema } from "../schemas/base.schema";
import {
  CollectionListQueryDTO,
  CreateCollectionDTO,
  UpdateCollectionDTO,
} from "../schemas/collection.schema";
import {
  CollectionDto,
  CollectionWithRelations,
  collectionInclude,
  toCollectionDto,
} from "../dto/collection.dto";

const ensureUniqueCollectionName = async (
  storeId: string,
  name: string,
  excludeId?: string,
) => {
  const existing = await prisma.collection.findFirst({
    where: {
      storeId,
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Collection with this name already exists",
    );
  }
};

const assertThumbnailBelongsToStore = async (
  storeId: string,
  thumbnailImageId: string,
) => {
  const image = await prisma.galleryImage.findFirst({
    where: { id: thumbnailImageId, storeId },
    select: { id: true },
  });

  if (!image) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Thumbnail image not found in store",
    );
  }
};

const generateUniqueCollectionSlug = (
  storeId: string,
  name: string,
  excludeId?: string,
) =>
  generateUniqueSlug(
    name,
    async (candidate) => {
      const existing = await prisma.collection.findFirst({
        where: {
          storeId,
          slug: candidate,
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
      });
      return Boolean(existing);
    },
    "collection",
  );

export const createCollection = async (
  storeId: string,
  data: CreateCollectionDTO,
): Promise<CollectionDto> => {
  await ensureUniqueCollectionName(storeId, data.name);

  if (data.thumbnailImageId) {
    await assertThumbnailBelongsToStore(storeId, data.thumbnailImageId);
  }

  const slug = await generateUniqueCollectionSlug(storeId, data.name);

  const created = await prisma.collection.create({
    data: {
      storeId,
      name: data.name,
      slug,
      description: data.description || null,
      thumbnailImageId: data.thumbnailImageId || null,
    },
    include: collectionInclude,
  });

  return toCollectionDto(created);
};

export const getCollections = async (
  storeId: string,
  params: CollectionListQueryDTO,
) => {
  const { page, limit, query, sortBy, sortOrder } = params;

  const where: Prisma.CollectionWhereInput = { storeId };
  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { slug: { contains: query, mode: "insensitive" } },
    ];
  }

  const result = await paginate(
    prisma.collection,
    where,
    { [sortBy]: sortOrder },
    { page, limit },
    collectionInclude,
  );

  return {
    ...result,
    docs: (result.docs as CollectionWithRelations[]).map(toCollectionDto),
  };
};

export const getCollectionByIdOrSlug = async (
  storeId: string,
  identifier: string,
): Promise<CollectionDto> => {
  const isUuid = uuidSchema.safeParse(identifier).success;

  let collection = isUuid
    ? await prisma.collection.findFirst({
        where: { id: identifier, storeId },
        include: collectionInclude,
      })
    : null;

  if (!collection) {
    collection = await prisma.collection.findFirst({
      where: { slug: identifier, storeId },
      include: collectionInclude,
    });
  }

  if (!collection) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Collection not found");
  }

  return toCollectionDto(collection);
};

export const updateCollection = async (
  storeId: string,
  collectionId: string,
  data: UpdateCollectionDTO,
): Promise<CollectionDto> => {
  const existing = await prisma.collection.findFirst({
    where: { id: collectionId, storeId },
    select: { id: true, name: true, slug: true },
  });

  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Collection not found");
  }

  const updateData: Prisma.CollectionUncheckedUpdateInput = {};

  if (data.name !== undefined) {
    await ensureUniqueCollectionName(storeId, data.name, collectionId);
    updateData.name = data.name;
    if (existing.name.trim() !== data.name.trim()) {
      updateData.slug = await generateUniqueCollectionSlug(
        storeId,
        data.name,
        collectionId,
      );
    }
  }

  if (data.description !== undefined) {
    updateData.description = data.description || null;
  }

  if (data.thumbnailImageId !== undefined) {
    if (data.thumbnailImageId) {
      await assertThumbnailBelongsToStore(storeId, data.thumbnailImageId);
      updateData.thumbnailImageId = data.thumbnailImageId;
    } else {
      updateData.thumbnailImageId = null;
    }
  }

  const updated = await prisma.collection.update({
    where: { id: collectionId },
    data: updateData,
    include: collectionInclude,
  });

  return toCollectionDto(updated);
};

export const deleteCollection = async (
  storeId: string,
  collectionId: string,
): Promise<{ id: string }> => {
  const existing = await prisma.collection.findFirst({
    where: { id: collectionId, storeId },
    select: { id: true },
  });

  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Collection not found");
  }

  await prisma.collection.delete({ where: { id: collectionId } });

  return { id: collectionId };
};
