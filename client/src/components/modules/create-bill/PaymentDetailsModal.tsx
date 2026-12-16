"use client";

import type { ComponentType } from "react";
import { useState } from "react";
import {
  ArrowRight,
  Banknote,
  Clock,
  CreditCard,
  Landmark,
  QrCode,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal, ModalFooter, ModalHeader } from "@/components/ui/modal";
import {
  PAYMENT_METHOD_MAP,
  PAYMENT_METHOD_OPTIONS,
} from "@/constants/paymentMethods";
import { InvoicePaymentMethod } from "@/types/dto/invoiceDto";
import { cn } from "@/utils/cn";
import { roundToDecimal } from "@/utils/conversion";

export interface PaymentDetailsModalConfirmData {
  paymentMethod: InvoicePaymentMethod;
  paymentReference: string;
  paymentNote: string;
  paidAmount: number;
  dueAmount: number;
}

interface PaymentDetailsModalProps {
  openState: boolean;
  invoiceNumber?: string;
  total: number;
  currencySymbol: string;
  initialValues: {
    paymentMethod?: InvoicePaymentMethod | null;
    paymentReference?: string | null;
    paymentNote?: string | null;
    paidAmount?: number;
  };
  onConfirm: (data: PaymentDetailsModalConfirmData) => void;
  onClose: () => void;
}

const PAYMENT_METHOD_ICONS: Record<
  InvoicePaymentMethod,
  ComponentType<{ className?: string }>
> = {
  [InvoicePaymentMethod.CASH]: Banknote,
  [InvoicePaymentMethod.UPI]: QrCode,
  [InvoicePaymentMethod.CARD]: CreditCard,
  [InvoicePaymentMethod.BANK]: Landmark,
  [InvoicePaymentMethod.CREDIT]: Clock,
  [InvoicePaymentMethod.OTHER]: Wallet,
};

export const PaymentDetailsModal = ({
  openState,
  invoiceNumber,
  total,
  currencySymbol,
  initialValues,
  onConfirm,
  onClose,
}: PaymentDetailsModalProps) => {
  const [paymentMethod, setPaymentMethod] = useState<InvoicePaymentMethod>(
    initialValues.paymentMethod || InvoicePaymentMethod.CASH,
  );
  const [paymentReference, setPaymentReference] = useState<string>(
    initialValues.paymentReference || "",
  );
  const [paymentNote, setPaymentNote] = useState<string>(
    initialValues.paymentNote || "",
  );
  const [paidAmountStr, setPaidAmountStr] = useState<string>(
    String(initialValues.paidAmount ?? total),
  );
  const [prevOpen, setPrevOpen] = useState(openState);

  if (openState !== prevOpen) {
    setPrevOpen(openState);
    if (openState) {
      const method = initialValues.paymentMethod || InvoicePaymentMethod.CASH;
      setPaymentMethod(method);
      setPaymentReference(initialValues.paymentReference || "");
      setPaymentNote(initialValues.paymentNote || "");
      const initialPaid =
        initialValues.paidAmount !== undefined
          ? initialValues.paidAmount
          : method === InvoicePaymentMethod.CREDIT
            ? 0
            : total;
      setPaidAmountStr(String(initialPaid));
    }
  }

  const parsedPaidAmount = roundToDecimal(
    Math.max(0, Number(paidAmountStr) || 0),
  );
  const dueAmount = roundToDecimal(Math.max(0, total - parsedPaidAmount));

  const activeMeta =
    PAYMENT_METHOD_MAP[paymentMethod] ?? PAYMENT_METHOD_OPTIONS[0];

  const handleMethodSelect = (nextMethod: InvoicePaymentMethod) => {
    if (nextMethod !== paymentMethod) {
      if (
        nextMethod === InvoicePaymentMethod.CREDIT &&
        parsedPaidAmount === total
      ) {
        setPaidAmountStr("0");
      } else if (
        nextMethod !== InvoicePaymentMethod.CREDIT &&
        paymentMethod === InvoicePaymentMethod.CREDIT &&
        parsedPaidAmount === 0
      ) {
        setPaidAmountStr(String(total));
      }
    }
    setPaymentMethod(nextMethod);
  };

  const getPaymentStatusBadge = () => {
    if (total <= 0) return <Badge variant="secondary">No items</Badge>;
    if (dueAmount <= 0) return <Badge variant="success">Paid</Badge>;
    if (parsedPaidAmount > 0) return <Badge variant="warning">Partial</Badge>;
    return <Badge variant="danger">Due</Badge>;
  };

  const handleContinue = () => {
    onConfirm({
      paymentMethod,
      paymentReference: paymentReference.trim(),
      paymentNote: paymentNote.trim(),
      paidAmount: parsedPaidAmount,
      dueAmount,
    });
  };

  return (
    <Modal
      openState={openState}
      onClose={onClose}
      className="w-[92vw] sm:w-[30rem] space-y-4"
      header={
        <ModalHeader
          icon={<Wallet />}
          title="Payment Details"
          subtitle={invoiceNumber ? `Invoice #${invoiceNumber}` : undefined}
        />
      }
      footer={
        <ModalFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleContinue}>
            Continue to Invoice
            <ArrowRight size={16} />
          </Button>
        </ModalFooter>
      }
    >
      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3.5 py-2.5">
        <div>
          <p className="text-xs text-muted-foreground">Bill Total</p>
          <p className="text-lg font-semibold text-foreground tabular-nums">
            {currencySymbol}
            {total}
          </p>
        </div>
        {getPaymentStatusBadge()}
      </div>

      <div>
        <Label className="mb-2">Payment Method</Label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {PAYMENT_METHOD_OPTIONS.map((option) => {
            const Icon = PAYMENT_METHOD_ICONS[option.value];
            const isSelected = paymentMethod === option.value;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleMethodSelect(option.value)}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-lg border px-3 text-left text-sm transition-colors cursor-pointer",
                  "focus-visible:outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                  isSelected
                    ? "border-primary bg-primary/10 text-primary font-medium ring-1 ring-primary/30"
                    : "border-border bg-card text-foreground hover:bg-muted/50",
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    isSelected ? "text-primary" : "text-muted-foreground",
                  )}
                />
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="modal-paid-amount" className="mb-0">
            Paid Amount
          </Label>
          {total > 0 && (
            <div className="flex items-center gap-3 text-xs">
              {parsedPaidAmount !== total && (
                <button
                  type="button"
                  className="text-primary hover:underline cursor-pointer"
                  onClick={() => setPaidAmountStr(String(total))}
                >
                  Pay full
                </button>
              )}
              {parsedPaidAmount !== 0 && (
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                  onClick={() => setPaidAmountStr("0")}
                >
                  Mark unpaid
                </button>
              )}
            </div>
          )}
        </div>
        <Input
          id="modal-paid-amount"
          type="number"
          min="0"
          step="any"
          placeholder="0.00"
          autoFocus
          icon={<span className="text-xs font-medium">{currencySymbol}</span>}
          inputClass="tabular-nums font-medium"
          value={paidAmountStr}
          onValueChange={(val) => {
            if (val === "") {
              setPaidAmountStr("");
              return;
            }
            const num = Number(val);
            setPaidAmountStr(num < 0 ? "0" : val);
          }}
        />
        <div className="flex items-center justify-between pt-0.5 text-xs">
          <span className="text-muted-foreground">Remaining Due</span>
          <span
            className={
              dueAmount > 0
                ? "text-destructive font-semibold tabular-nums"
                : "text-success font-medium tabular-nums"
            }
          >
            {currencySymbol}
            {dueAmount}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="modal-payment-reference">
            {activeMeta.referenceLabel}
          </Label>
          <Input
            id="modal-payment-reference"
            placeholder={activeMeta.referencePlaceholder}
            maxLength={150}
            value={paymentReference}
            onValueChange={setPaymentReference}
          />
        </div>

        <div>
          <Label htmlFor="modal-payment-note">Payment Note</Label>
          <Input
            id="modal-payment-note"
            placeholder="Optional remarks"
            maxLength={500}
            value={paymentNote}
            onValueChange={setPaymentNote}
          />
        </div>
      </div>
    </Modal>
  );
};
