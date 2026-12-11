"use client";

import React from "react";
import { useSelector } from "react-redux";
import { InvoiceFormState } from "@/helpers/invoiceHelper";
import { formatDateStr } from "@/utils/formatDate";
import { convertUnit, formatQuantityWithUnit } from "@/utils/conversion";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { ConditionalDiv } from "@/components/ui/conditional-div";
import { getPaymentMethodLabel } from "@/constants/paymentMethods";
import { cn } from "@/utils/cn";
import { Dot } from "lucide-react";

interface Props extends React.ComponentPropsWithoutRef<"div"> {
  invoice: InvoiceFormState;
  pageSize?: string;
}

type DetailLineProps = {
  label: string;
  value?: React.ReactNode;
  className?: string;
};

const hasValue = (value: unknown) =>
  value !== undefined && value !== null && value !== "";

const formatAmount = (value?: number, currencySymbol = "₹") =>
  `${currencySymbol}${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const DetailLine = ({ label, value, className }: DetailLineProps) => {
  return (
    <ConditionalDiv
      condition={hasValue(value)}
      className={cn("flex justify-between gap-3 leading-snug", className)}
    >
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground wrap-break-word">
        {value}
      </span>
    </ConditionalDiv>
  );
};

export const InvoiceDocument = React.forwardRef<HTMLDivElement, Props>(
  ({ invoice, pageSize = "80mm", className, ...props }, ref) => {
    const {
      data: { currentStore, storeSettings, currencySymbol },
    } = useSelector(selectCurrentStoreState);

    const formatAmountWithCurrency = (value?: number) =>
      formatAmount(value, currencySymbol);

    const customerDetails = invoice.customer;
    const bankDetails = storeSettings?.invoiceBankDetails;
    const hasCustomerDetails = [
      customerDetails?.name,
      customerDetails?.phoneNumber,
      customerDetails?.email,
      customerDetails?.address,
    ].some(hasValue);
    const hasBankDetails = [
      bankDetails?.accountName,
      bankDetails?.accountNumber,
      bankDetails?.bankName,
      bankDetails?.bankCode,
    ].some(hasValue);
    const hasPaymentDetails =
      hasBankDetails || hasValue(storeSettings?.invoicePaymentQrCode);
    const storeName =
      storeSettings?.invoiceStoreName || currentStore?.name || "Invoice";
    const storeAddress =
      storeSettings?.invoiceStoreAddress || currentStore?.addressLine;
    const isCompact =
      pageSize !== "112mm" && pageSize !== "210mm" && pageSize !== "216mm";

    return (
      <div
        id="print-section"
        ref={ref}
        className={cn(
          "h-full bg-card text-foreground border border-border rounded-lg shadow-sm",
          "print:shadow-none print:rounded-none print:m-0 print:border-none",
          isCompact ? "p-2 text-[10px]" : "p-4 text-xs",
          className,
        )}
        style={{ width: pageSize }}
        {...props}
      >
        <header
          className={cn(
            "border-b border-border pb-2",
            isCompact ? "space-y-2" : "flex items-start justify-between gap-4",
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground pr-1">
                  Invoice
                </p>
                <h1
                  className={cn(
                    "font-bold leading-tight text-foreground wrap-break-word",
                    isCompact ? "text-sm" : "text-xl",
                  )}
                >
                  {storeName}
                </h1>
              </div>
              <ConditionalDiv condition={storeSettings?.invoiceStoreLogoUrl}>
                <img
                  src={storeSettings.invoiceStoreLogoUrl}
                  alt={storeName}
                  className={cn(
                    "shrink-0 rounded border border-border object-contain",
                    isCompact ? "h-9 w-9" : "h-12 w-12",
                  )}
                />
              </ConditionalDiv>
            </div>
            <ConditionalDiv
              condition={
                storeAddress ||
                currentStore?.contactNo ||
                currentStore?.contactEmail
              }
              className="mt-1 text-muted-foreground"
            >
              <ConditionalDiv
                condition={storeAddress}
                className="whitespace-pre-line leading-tight wrap-break-word"
              >
                {storeAddress}
              </ConditionalDiv>
              <ConditionalDiv
                condition={currentStore?.contactNo || currentStore.contactEmail}
                className="flex flex-wrap items-center"
              >
                <ConditionalDiv
                  condition={currentStore?.contactNo}
                  className="wrap-break-word"
                >
                  {currentStore.contactNo}
                </ConditionalDiv>
                {currentStore?.contactEmail && currentStore?.contactNo && (
                  <Dot size={15} />
                )}
                <ConditionalDiv
                  condition={currentStore?.contactEmail}
                  className="wrap-break-word"
                >
                  {currentStore.contactEmail}
                </ConditionalDiv>
              </ConditionalDiv>
            </ConditionalDiv>
          </div>

          <div
            className={cn(
              "shrink-0 rounded bg-muted/50 p-2",
              isCompact ? "space-y-0.5" : "min-w-36 space-y-1",
            )}
          >
            <DetailLine label="No." value={invoice.invoiceNumber} />
            <DetailLine
              label="Date"
              value={formatDateStr(invoice.issueDate).dashedDate}
            />
          </div>
        </header>

        <section
          className={cn(
            "py-2",
            isCompact ? "space-y-2" : "grid grid-cols-2 gap-4",
          )}
        >
          <ConditionalDiv condition={hasCustomerDetails} className="min-w-0">
            <p className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
              Bill To
            </p>
            <ConditionalDiv
              condition={customerDetails?.name}
              className="font-semibold text-foreground wrap-break-word"
            >
              {customerDetails?.name}
            </ConditionalDiv>
            <ConditionalDiv
              condition={customerDetails?.phoneNumber}
              className="text-foreground/80 wrap-break-word"
            >
              {customerDetails?.phoneNumber}
            </ConditionalDiv>
            <ConditionalDiv
              condition={customerDetails?.email}
              className="text-foreground/80 wrap-break-word"
            >
              {customerDetails?.email}
            </ConditionalDiv>
            <ConditionalDiv
              condition={customerDetails?.address}
              className="whitespace-pre-line text-foreground/80 wrap-break-word"
            >
              {customerDetails?.address}
            </ConditionalDiv>
          </ConditionalDiv>

          <div
            className={cn("space-y-0.5", !hasCustomerDetails && "col-span-2")}
          >
            <p className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
              Payment Summary
            </p>
            <DetailLine
              label="Payment Method"
              value={getPaymentMethodLabel(invoice.paymentMethod)}
            />
            <DetailLine label="Payment Ref." value={invoice.paymentReference} />
            <DetailLine
              label="Paid"
              value={formatAmountWithCurrency(invoice.paidAmount)}
            />
            <DetailLine
              label="Due"
              value={formatAmountWithCurrency(invoice.dueAmount)}
              className={invoice.dueAmount > 0 ? "text-destructive" : undefined}
            />
            <DetailLine label="Payment Note" value={invoice.paymentNote} />
          </div>
        </section>

        <section className="py-2">
          <table className="w-full border-collapse table-fixed">
            <colgroup>
              <col className="w-7/12" />
              <col className="w-2/12" />
              <col className="w-3/12" />
            </colgroup>
            <thead>
              <tr className="border-b border-input text-[9px] uppercase tracking-wide text-muted-foreground">
                <th className="py-1.5 pr-2 text-left font-semibold">Item</th>
                <th className="px-1 py-1.5 text-center font-semibold">Qty</th>
                <th className="py-1.5 pl-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>

            <tbody>
              {invoice.billItems?.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="py-1.5 pr-2 align-top">
                    <p className="font-medium leading-tight text-foreground wrap-break-word">
                      {item.product?.name || item.productName}
                    </p>
                  </td>
                  <td className="px-1 py-1.5 text-center align-top text-foreground/80">
                    <span className="inline-block min-w-10 wrap-break-word">
                      {formatQuantityWithUnit(
                        item.netQuantity,
                        item.stockUnit,
                        convertUnit(item.stockUnit, storeSettings?.customUnits),
                      )}
                    </span>
                  </td>
                  <td className="py-1.5 pl-2 text-right align-top font-medium">
                    {formatAmountWithCurrency(item.totalPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="pt-2">
          <div className="ml-auto space-y-0.5">
            <DetailLine
              label="Subtotal"
              value={formatAmountWithCurrency(invoice.subTotal)}
            />
            <ConditionalDiv condition={Number(invoice.discountAmount || 0) > 0}>
              <DetailLine
                label="Discount"
                value={`-${formatAmountWithCurrency(invoice.discountAmount)}`}
              />
            </ConditionalDiv>
            <ConditionalDiv condition={Number(invoice.taxRate || 0) > 0}>
              <DetailLine
                label={`Tax (${invoice.taxRate}%)`}
                value={formatAmountWithCurrency(invoice.taxAmount)}
              />
            </ConditionalDiv>
            <div className="mt-1.5 flex justify-between gap-3 border-t border-input pt-1.5 text-sm font-bold">
              <span>Total</span>
              <span className="text-right">
                {formatAmountWithCurrency(invoice.total)}
              </span>
            </div>
          </div>
        </section>

        <ConditionalDiv condition={hasPaymentDetails}>
          <section
            className={cn(
              "mt-2 border-t border-border pt-2",
              isCompact
                ? "space-y-2"
                : "flex items-start justify-between gap-4",
            )}
          >
            <ConditionalDiv
              condition={hasBankDetails}
              className="min-w-0 flex-1"
            >
              <p className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                Bank Details
              </p>
              <DetailLine label="Name" value={bankDetails?.accountName} />
              <DetailLine label="A/C" value={bankDetails?.accountNumber} />
              <DetailLine label="Bank" value={bankDetails?.bankName} />
              <DetailLine label="Code" value={bankDetails?.bankCode} />
            </ConditionalDiv>

            <ConditionalDiv condition={storeSettings?.invoicePaymentQrCode}>
              <div
                className={cn(
                  "shrink-0",
                  isCompact ? "text-left" : "text-center",
                )}
              >
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Scan To Pay
                </p>
                <img
                  src={storeSettings.invoicePaymentQrCode}
                  alt="Payment QR code"
                  className={cn(
                    "rounded border border-border object-contain",
                    isCompact ? "h-[72px] w-[72px]" : "h-20 w-20",
                  )}
                />
              </div>
            </ConditionalDiv>
          </section>
        </ConditionalDiv>

        <footer className="mt-2 border-t border-border pt-2 text-center text-[9px] leading-tight text-muted-foreground">
          {storeSettings?.invoiceFooterNote || "Thank you for your business!"}
        </footer>
      </div>
    );
  },
);
