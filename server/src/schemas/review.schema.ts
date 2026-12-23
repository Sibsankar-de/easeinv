import { z } from "zod";
import { uuidSchema } from "./base.schema";

export const reviewTokenQuerySchema = z.object({
  token: z.string().trim().min(1, "Review token is required"),
});

export const submitReviewItemSchema = z.object({
  productId: uuidSchema,
  rating: z
    .number()
    .int("Rating must be a whole number")
    .min(1, "Rating must be between 1 and 5")
    .max(5, "Rating must be between 1 and 5"),
  title: z
    .string()
    .trim()
    .max(120, "Review title must be 120 characters or fewer")
    .optional(),
  comment: z
    .string()
    .trim()
    .min(3, "Review comment must be at least 3 characters")
    .max(2000, "Review comment must be 2000 characters or fewer"),
});

export const submitReviewsSchema = z
  .object({
    token: z.string().trim().min(1, "Review token is required"),
    reviews: z
      .array(submitReviewItemSchema)
      .min(1, "Please review at least one product"),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.reviews.forEach((item, index) => {
      if (seen.has(item.productId)) {
        ctx.addIssue({
          code: "custom",
          path: ["reviews", index, "productId"],
          message: "Duplicate review for the same product is not allowed",
        });
      }
      seen.add(item.productId);
    });
  });

export const reviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  productId: uuidSchema.optional(),
  query: z.string().trim().optional(),
  sortBy: z.enum(["createdAt", "rating"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const externalReviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  sortBy: z.enum(["createdAt", "rating"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type SubmitReviewsDto = z.infer<typeof submitReviewsSchema>;
export type ReviewQueryDto = z.infer<typeof reviewQuerySchema>;
export type ExternalReviewQueryDto = z.infer<typeof externalReviewQuerySchema>;
