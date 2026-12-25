import { Category, Prisma } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { ApiError } from "../utils/apiErrorHandler";
import { prisma } from "../lib/prisma";
import { paginate } from "../utils/paginate";
import { CategoryListQueryDTO } from "../schemas/category.schema";
import { CategoryDto, toCategoryDto } from "../dto/category.dto";

export const createCategory = async (
  storeId: string,
  name: string,
): Promise<CategoryDto> => {
  const existingCategory = await prisma.category.findFirst({
    where: { storeId, name: { equals: name, mode: "insensitive" } },
  });
  if (existingCategory) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Category with this name already exists",
    );
  }

  const newCategory = await prisma.category.create({
    data: { name, storeId },
  });

  if (!newCategory) {
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Failed to create category.",
    );
  }

  return toCategoryDto(newCategory);
};

export const getCategories = async (
  storeId: string,
  params: CategoryListQueryDTO,
) => {
  const { page, limit, query, sortBy, sortOrder } = params;

  const where: Prisma.CategoryWhereInput = { storeId };
  if (query) {
    where.name = { contains: query, mode: "insensitive" };
  }

  const result = await paginate(
    prisma.category,
    where,
    { [sortBy]: sortOrder },
    { page, limit },
  );

  return {
    ...result,
    docs: (result.docs as Category[]).map(toCategoryDto),
  };
};

export const getCategoriesByStore = async (
  storeId: string,
): Promise<CategoryDto[]> => {
  const categories = await prisma.category.findMany({
    where: { storeId },
  });
  return categories.map(toCategoryDto);
};

export const updateCategory = async (
  storeId: string,
  categoryId: string,
  name: string,
): Promise<CategoryDto> => {
  const existingCategory = await prisma.category.findFirst({
    where: { id: categoryId, storeId },
  });

  if (!existingCategory) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Category not found");
  }

  const duplicateCategory = await prisma.category.findFirst({
    where: {
      storeId,
      name: { equals: name, mode: "insensitive" },
      id: { not: categoryId },
    },
  });

  if (duplicateCategory) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Category with this name already exists",
    );
  }

  const updatedCategory = await prisma.category.update({
    where: { id: categoryId },
    data: { name },
  });

  return toCategoryDto(updatedCategory);
};

export const deleteCategory = async (
  storeId: string,
  categoryId: string,
): Promise<{ id: string }> => {
  const existingCategory = await prisma.category.findFirst({
    where: { id: categoryId, storeId },
  });

  if (!existingCategory) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Category not found");
  }

  await prisma.category.delete({
    where: { id: categoryId },
  });

  return { id: categoryId };
};
