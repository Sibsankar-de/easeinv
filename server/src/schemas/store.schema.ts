import { z } from "zod";
import { storeTypeList } from "../enums/store.enum";
import { invoicePaymentMethodList } from "../enums/invoice.enum";
import { productSeoSchema } from "./product.schema";

export const storeCreateUpdateSchema = z.object({
  name: z.string().trim().min(1, "Store name is required"),
  currencyCode: z.string().trim().min(1, "Currency code is required"),
  type: z.enum(storeTypeList),

  contactEmail: z.email("Invalid email").or(z.literal("")).optional(),
  contactNo: z.string().trim().optional(),

  addressLine: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  zipCode: z.string().trim().optional(),
  country: z.string().trim(),
});

export const createStoreSchema = storeCreateUpdateSchema;
export const updateStoreSchema = storeCreateUpdateSchema;

export const onlineStoreContactSchema = z.object({
  email: z.email("Invalid email").or(z.literal("")).default(""),
  phone: z.string().trim().max(40).default(""),
  address: z.string().trim().max(300).default(""),
  supportHours: z.string().trim().max(120).default(""),
});

export const updateStoreSettingsSchema = z
  .object({
    invoiceStoreName: z.string().trim().optional(),
    invoiceStoreAddress: z.string().trim().optional(),
    invoiceStoreContactNo: z.string().trim().optional(),
    invoiceStoreEmail: z.email("Invalid email").or(z.literal("")).optional(),
    invoicePaymentQrCode: z.string().trim().optional(),
    invoiceStoreLogoUrl: z.string().trim().optional(),
    enableInventoryTracking: z.boolean().optional(),
    roundupInvoiceTotal: z.boolean().optional(),
    enableFastBilling: z.boolean().optional(),
    enableExternalCustomerAuth: z.boolean().optional(),
    defaultPaymentMethod: z.enum(invoicePaymentMethodList).optional(),
    termsAndConditions: z.string().trim().optional(),
    onlineStoreContact: onlineStoreContactSchema.optional(),
    onlineStoreSeo: productSeoSchema.optional(),
    autoAnswerQuestions: z.boolean().optional(),
  })
  .loose();

export type OnlineStoreContactDto = z.infer<typeof onlineStoreContactSchema>;
export type StoreCreateUpdateDTO = z.infer<typeof storeCreateUpdateSchema>;
export type CreateStoreDTO = StoreCreateUpdateDTO;
export type UpdateStoreDTO = StoreCreateUpdateDTO;
export type UpdateStoreSettingsDTO = z.infer<typeof updateStoreSettingsSchema>;
