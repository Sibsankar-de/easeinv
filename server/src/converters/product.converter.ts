import { z } from "zod";
import { parseJson, parseJsonArray } from "../utils/jsonConverter";
import {
  productExtraDataSchema,
  pricePerQuantityItemSchema,
  unitGroupSchema,
  variantOptionSchema,
  productSeoSchema,
} from "../schemas/product.schema";

export const unitGroupConverter = (raw: unknown) =>
  parseJson(unitGroupSchema, raw);

export const pricePerQuantityConverter = (raw: unknown) =>
  parseJson(pricePerQuantityItemSchema, raw);

export const productExtraDataConverter = (raw: unknown) =>
  parseJson(productExtraDataSchema, raw);

export const variantOptionsConverter = (raw: unknown) =>
  parseJsonArray(z.array(variantOptionSchema), raw);

export const productSeoConverter = (raw: unknown) =>
  parseJson(productSeoSchema, raw);
