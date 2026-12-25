import z from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required"),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required"),
});

export const categoryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  query: z.string().trim().optional().default(""),
  sortBy: z.enum(["name", "createdAt", "updatedAt"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateCategoryDTO = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDTO = z.infer<typeof updateCategorySchema>;
export type CategoryListQueryDTO = z.infer<typeof categoryListQuerySchema>;
