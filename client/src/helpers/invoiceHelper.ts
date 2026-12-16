import {
  BillItemType,
  CreateInvoiceDto,
  InvoicePaymentMethod,
  InvoiceStatus,
} from "@/types/dto/invoiceDto";

export type InvoiceFormState = {
  id?: string;
  invoiceId?: string;
  storeId?: string;
  status?: InvoiceStatus;
  invoiceNumber: string;
  issueDate: string | Date;
  subTotal: number;
  total: number;
  totalProfit?: number;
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
  billItems?: BillItemType[];
  customer?: {
    id?: string;
    name?: string;
    phoneNumber?: string | null;
    address?: string | null;
    email?: string | null;
  };
};

export const transformInvoicePayload = (
  payload: InvoiceFormState,
): CreateInvoiceDto & {
  storeId: string;
  status: InvoiceStatus;
  invoiceId?: string;
} => {
  const { id, invoiceId, storeId, status, billItems, customer, ...rest } =
    payload;

  const transformedItems = (billItems || [])
    .filter((item) => Boolean(item.product?.id))
    .map((item) => ({
      productId: item.product!.id,
      netQuantity: item.netQuantity,
      totalPrice: item.totalPrice,
      stockUnit: item.stockUnit,
      pricePerQuantity: item.pricePerQuantity || undefined,
    }));

  const mappedCustomer = {
    id: customer?.id || undefined,
    name: customer?.name || "",
    phoneNumber: customer?.phoneNumber || null,
    address: customer?.address || null,
    email: customer?.email || null,
  };

  return {
    invoiceId: invoiceId || id || undefined,
    storeId: storeId ?? "",
    status: status ?? InvoiceStatus.DRAFTED,
    invoiceNumber: rest.invoiceNumber,
    issueDate: rest.issueDate,
    paidAmount: rest.paidAmount,
    discountPercent: rest.discountPercent || 0,
    taxRate: rest.taxRate || 0,
    roundupTotal: rest.roundupTotal || false,
    note: rest.note || "",
    paymentMethod: rest.paymentMethod ?? null,
    paymentReference: rest.paymentReference?.trim() || null,
    paymentNote: rest.paymentNote?.trim() || null,
    billItems: transformedItems,
    customer: mappedCustomer,
  };
};
