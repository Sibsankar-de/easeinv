"use client";

import { InvoiceDocument } from "@/components/sections/InvoiceDocument";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Modal, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { pageSizes } from "@/constants/pageSizeMaps";
import { InvoiceFormState } from "@/helpers/invoiceHelper";
import {
  CloudCheck,
  PrinterCheck,
  CheckCheck,
  Printer,
  ArrowLeft,
} from "lucide-react";
import { useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { InvoiceStatus } from "@/types/dto/invoiceDto";
import { DropdownButton, DropdownMenuItem } from "@/components/ui/dropdown-button";

type PrintModalType = {
  openState: boolean;
  invoiceData: InvoiceFormState;
  isSaving: boolean;
  isInvoiceIssued: boolean;
  invoiceId?: string | null;
  onEditPayment?: () => void;
  onSave: (status: InvoiceStatus) => void;
  onClose: () => void;
};

export const PrintModal = ({
  openState,
  invoiceData,
  isInvoiceIssued,
  invoiceId,
  isSaving,
  onEditPayment,
  onSave,
  onClose,
}: PrintModalType) => {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = useState("80mm");

  const handlePrint = useReactToPrint({
    contentRef: invoiceRef,
    pageStyle: `
      @page {
        margin: 0;
      }

      @media print {
        html, body {
          width: ${pageSize};
          margin: 0;
          padding: 0;
        }
      }
    `,
  });

  const handleIssueAndPrint = () => {
    if (!isInvoiceIssued) {
      onSave(InvoiceStatus.ISSUED);
    }
    handlePrint();
  };

  const issueDropdownItems: DropdownMenuItem[] = [
    {
      label: "Issue without printing",
      icon: <CheckCheck className="w-4 h-4 text-primary" />,
      onClick: () => onSave(InvoiceStatus.ISSUED),
    },
    {
      label: "Print without issuing",
      icon: <Printer className="w-4 h-4 text-muted-foreground" />,
      onClick: handlePrint,
    },
  ];

  return (
    <Modal
      openState={openState}
      className="flex h-[calc(100dvh-11rem)] min-h-[32rem] w-[92vw] max-w-5xl flex-col gap-4 overflow-hidden md:w-[60vw] lg:w-[50vw]"
      onClose={onClose}
      header={
        <ModalHeader
          title={isInvoiceIssued ? "Print Invoice" : "Issue and print Invoice"}
        />
      }
      footer={
        <ModalFooter>
          <div className="flex w-full gap-2">
            {!isInvoiceIssued ? (
              <DropdownButton
                className="flex-1"
                onClick={handleIssueAndPrint}
                items={issueDropdownItems}
                variant="primary"
                disabled={isSaving}
                loading={isSaving}
                placement="top"
              >
                <PrinterCheck size={18} />
                Issue & print bill
              </DropdownButton>
            ) : (
              <Button
                className="w-full justify-center flex-1"
                onClick={handlePrint}
                disabled={isSaving}
                loading={isSaving}
                autoFocus
              >
                <PrinterCheck size={18} />
                Print bill
              </Button>
            )}
            <Button
              variant="outline"
              className="text-success"
              disabled={isSaving || isInvoiceIssued}
              loading={isSaving}
              onClick={() => onSave(InvoiceStatus.DRAFTED)}
            >
              <CloudCheck size={18} />
              {invoiceId ? "Update Draft" : "Save as Draft"}
            </Button>
          </div>
        </ModalFooter>
      }
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        {!isInvoiceIssued && onEditPayment ? (
          <Button
            variant="link"
            size="xs"
            onClick={onEditPayment}
            disabled={isSaving}
          >
            <ArrowLeft />
            Change payment method
          </Button>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2">
          <Label
            htmlFor="invoice-page-size"
            className="mb-0 text-muted-foreground"
          >
            Page size
          </Label>
          <Select
            id="invoice-page-size"
            options={pageSizes}
            placeholder="Select page size"
            value={pageSize}
            onChange={(e) => setPageSize(e)}
            className="w-40"
          />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-auto rounded-lg bg-muted/50 p-4 ring-1 ring-foreground/5">
        <InvoiceDocument
          invoice={invoiceData}
          ref={invoiceRef}
          pageSize={pageSize}
        />
      </div>
    </Modal>
  );
};
