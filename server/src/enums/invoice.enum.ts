import {
  InvoiceStatus,
  InvoicePaymentStatus,
  InvoicePurpose,
  InvoicePaymentMethod,
} from "@prisma/client";

export const invoiceStatusList = Object.values(InvoiceStatus);
export const invoicePaymentStatusList = Object.values(InvoicePaymentStatus);
export const invoicePurposeList = Object.values(InvoicePurpose);
export const invoicePaymentMethodList = Object.values(InvoicePaymentMethod);
