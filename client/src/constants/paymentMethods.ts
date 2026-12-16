import { InvoicePaymentMethod } from "@/types/dto/invoiceDto";

export interface PaymentMethodMeta {
  value: InvoicePaymentMethod;
  label: string;
  description: string;
  referenceLabel: string;
  referencePlaceholder: string;
}

export const PAYMENT_METHOD_OPTIONS: PaymentMethodMeta[] = [
  {
    value: InvoicePaymentMethod.CASH,
    label: "Cash",
    description: "Paid in cash",
    referenceLabel: "Receipt / Reference No.",
    referencePlaceholder: "Optional receipt reference",
  },
  {
    value: InvoicePaymentMethod.UPI,
    label: "UPI",
    description: "QR or UPI app",
    referenceLabel: "UPI / Transaction Ref",
    referencePlaceholder: "e.g. UTR or UPI ref no.",
  },
  {
    value: InvoicePaymentMethod.CARD,
    label: "Card",
    description: "Debit or credit card",
    referenceLabel: "Card / Auth Reference",
    referencePlaceholder: "e.g. Last 4 digits or auth code",
  },
  {
    value: InvoicePaymentMethod.BANK,
    label: "Bank",
    description: "NEFT, IMPS or RTGS",
    referenceLabel: "Bank Transfer Ref",
    referencePlaceholder: "e.g. UTR or transfer reference",
  },
  {
    value: InvoicePaymentMethod.CREDIT,
    label: "Credit",
    description: "Pay later / on credit",
    referenceLabel: "Credit Terms / Ref",
    referencePlaceholder: "e.g. Due in 15 days",
  },
  {
    value: InvoicePaymentMethod.OTHER,
    label: "Other",
    description: "Cheque or wallet",
    referenceLabel: "Method / Reference",
    referencePlaceholder: "e.g. Cheque #4021 or wallet",
  },
];

export const PAYMENT_METHOD_MAP: Record<
  InvoicePaymentMethod,
  PaymentMethodMeta
> = PAYMENT_METHOD_OPTIONS.reduce(
  (acc, item) => {
    acc[item.value] = item;
    return acc;
  },
  {} as Record<InvoicePaymentMethod, PaymentMethodMeta>,
);

export const getPaymentMethodLabel = (
  method?: InvoicePaymentMethod | string | null,
): string | undefined => {
  if (!method) return undefined;
  return (
    PAYMENT_METHOD_MAP[method as InvoicePaymentMethod]?.label ?? String(method)
  );
};
