import { ProductDto } from "./productDto";

export type BillItemType = {
  id: string; // local row key
  product?: ProductDto;
  productName?: string;
  pricePerQuantity?: {
    id: number;
    price: number;
    quantity: number;
    profitMargin?: number;
  };
  netQuantity: number;
  totalPrice: number;
  stockUnit: string;
  totalProfit: number;
};

export enum InvoiceStatus {
  ISSUED = "ISSUED",
  DRAFTED = "DRAFTED",
}

export enum InvoicePurpose {
  BILLING = "BILLING",
  ORDER = "ORDER",
}

export enum InvoicePaymentMethod {
  CASH = "CASH",
  UPI = "UPI",
  CARD = "CARD",
  BANK = "BANK",
  CREDIT = "CREDIT",
  OTHER = "OTHER",
}

export interface CreateInvoiceDto {
  invoiceNumber: string;
  issueDate: string | Date;
  paidAmount: number;
  discountPercent?: number;
  taxRate?: number;
  roundupTotal?: boolean;
  note?: string;
  paymentMethod?: InvoicePaymentMethod | null;
  paymentReference?: string | null;
  paymentNote?: string | null;
  status?: InvoiceStatus;
  billItems: {
    productId: string;
    netQuantity: number;
    totalPrice: number;
    stockUnit: string;
    pricePerQuantity?: {
      id: number;
      price: number;
      quantity: number;
      profitMargin?: number;
    };
  }[];
  customer: {
    id?: string;
    name: string;
    phoneNumber?: string | null;
    address?: string | null;
    email?: string | null;
  };
}

export interface InvoiceDto {
  id: string;
  storeId: string;
  customerId?: string;
  customer?: {
    id?: string;
    name: string;
    phoneNumber?: string;
    address?: string;
    email?: string;
  };
  purpose?: InvoicePurpose | string;
  invoiceNumber: string;
  issueDate: Date;
  billItems: BillItemType[];
  subTotal: number;
  total: number;
  totalProfit: number;
  discountAmount?: number;
  discountPercent?: number;
  taxAmount?: number;
  taxRate?: number;
  dueAmount: number;
  paidAmount: number;
  roundupTotal?: boolean;
  note?: string;
  paymentMethod?: InvoicePaymentMethod | null;
  paymentReference?: string | null;
  paymentNote?: string | null;
  status: InvoiceStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface InvoiceSummaryDto {
  id: string;
  invoiceNumber: string;
  customer?: {
    id: string;
    name: string;
  };
  purpose?: InvoicePurpose | string;
  issueDate: Date;
  subTotal: number;
  total: number;
  dueAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  paymentMethod?: InvoicePaymentMethod | null;
}
