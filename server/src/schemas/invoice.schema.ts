import { z } from "zod";
import { pricePerQuantityItemSchema } from "./product.schema";
import {
  invoiceStatusList,
  invoicePaymentStatusList,
  invoicePurposeList,
  invoicePaymentMethodList,
} from "../enums/invoice.enum";
import { InvoiceStatus, InvoicePurpose } from "@prisma/client";

const billItemSchema = z.object({
  productId: z.uuid("Product id is required."),
  variantId: z.uuid().optional().nullable(),
  netQuantity: z.number().min(0, "Net quantity must be non-negative"),
  totalPrice: z.number().min(0, "Total price must be non-negative"),
  stockUnit: z.string(),
  pricePerQuantity: pricePerQuantityItemSchema.optional(),
  couponCode: z.string().optional(),
  couponDiscount: z.number().optional(),
});

const customerDetailsSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Customer name is required"),
  phoneNumber: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  email: z.email().optional().nullable(),
});

export const invoiceCreateUpdateSchema = z.object({
  invoiceNumber: z.string().trim().min(1, "Invoice number is required"),
  issueDate: z
    .string()
    .or(z.date())
    .transform((val) => new Date(val)),
  paidAmount: z.number().min(0, "Paid amount must be non-negative"),
  discountPercent: z.number().optional(),
  taxRate: z.number().optional().default(0),
  roundupTotal: z.boolean().optional().default(false),
  note: z.string().optional(),
  paymentMethod: z.enum(invoicePaymentMethodList).optional().nullable(),
  paymentReference: z
    .string()
    .trim()
    .max(150, "Payment reference must be at most 150 characters")
    .optional()
    .nullable(),
  paymentNote: z
    .string()
    .trim()
    .max(500, "Payment note must be at most 500 characters")
    .optional()
    .nullable(),
  status: z.enum(invoiceStatusList).optional().default(InvoiceStatus.DRAFTED),
  billItems: z
    .array(billItemSchema)
    .min(1, "At least one bill item is required"),
  customer: customerDetailsSchema,
});

export const updateInvoiceDueSchema = z.object({
  paidAmount: z.number().gt(0, "Paid amount must be greater than zero"),
});

export const invoiceExtraDataSchema = z.object({
  customer: z
    .object({
      name: z.string().default(""),
      phoneNumber: z
        .string()
        .nullish()
        .transform((val) => val ?? "")
        .default(""),
      address: z
        .string()
        .nullish()
        .transform((val) => val ?? "")
        .default(""),
      email: z
        .string()
        .nullish()
        .transform((val) => val ?? "")
        .default(""),
    })
    .default({ name: "", phoneNumber: "", address: "", email: "" }),
});

export type BillItemCreateDto = z.infer<typeof billItemSchema>;
export type InvoiceCustomerDto = z.infer<typeof customerDetailsSchema>;
export type InvoiceCreateUpdateDto = z.infer<typeof invoiceCreateUpdateSchema>;
export type InvoiceUpdateDueDto = z.infer<typeof updateInvoiceDueSchema>;
export type InvoiceExtraData = z.infer<typeof invoiceExtraDataSchema>;

export const invoiceExportQuerySchema = z.object({
  format: z.enum(["csv", "xlsx"]).default("csv"),
  query: z.string().optional().default(""),
  status: z.enum(invoiceStatusList as [string, ...string[]]).optional(),
  paymentStatus: z
    .enum(invoicePaymentStatusList as [string, ...string[]])
    .optional(),
  customerId: z.string().optional(),
  invoiceNumber: z.string().optional(),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type InvoiceExportQueryDTO = z.infer<typeof invoiceExportQuerySchema>;
