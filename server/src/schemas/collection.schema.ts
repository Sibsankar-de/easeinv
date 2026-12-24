import z from "zod";

export const createCollectionSchema = z.object({
  name: z.string().trim().min(1, "Collection name is required").max(120),
  description: z.string().trim().max(500).optional().nullable(),
  thumbnailImageId: z.uuid("Invalid thumbnail image ID").optional().nullable(),
});

export const updateCollectionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Collection name is required")
      .max(120)
      .optional(),
    description: z.string().trim().max(500).optional().nullable(),
    thumbnailImageId: z
      .uuid("Invalid thumbnail image ID")
      .optional()
      .nullable(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.thumbnailImageId !== undefined,
    { message: "At least one field must be provided for update" },
  );

export const collectionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  query: z.string().trim().optional().default(""),
  sortBy: z.enum(["name", "createdAt", "updatedAt"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateCollectionDTO = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionDTO = z.infer<typeof updateCollectionSchema>;
export type CollectionListQueryDTO = z.infer<typeof collectionListQuerySchema>;
