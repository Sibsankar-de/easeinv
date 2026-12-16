"use client";

import { useRef } from "react";
import Barcode from "react-barcode";
import { Download, ScanBarcode } from "lucide-react";
import { Modal, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarcodeType } from "@/types/dto/productDto";

interface BarcodePreviewModalProps {
  open: boolean;
  onClose: () => void;
  value: string;
  barcodeType: BarcodeType;
  productName?: string;
}

function hasValidCheckDigit(code: string) {
  const base = code.slice(0, -1);
  const check = Number(code.slice(-1));
  const digits = base.split("").map(Number).reverse();
  const sum = digits.reduce(
    (acc, d, idx) => acc + d * (idx % 2 === 0 ? 3 : 1),
    0,
  );
  return (10 - (sum % 10)) % 10 === check;
}

function resolveBarcodeFormat(value: string, barcodeType: BarcodeType) {
  const trimmed = value.trim();
  if (barcodeType === BarcodeType.EAN) {
    if (/^\d{13}$/.test(trimmed) && hasValidCheckDigit(trimmed)) {
      return "EAN13" as const;
    }
    if (/^\d{8}$/.test(trimmed) && hasValidCheckDigit(trimmed)) {
      return "EAN8" as const;
    }
  }
  if (barcodeType === BarcodeType.UPC) {
    if (/^\d{12}$/.test(trimmed) && hasValidCheckDigit(trimmed)) {
      return "UPC" as const;
    }
  }
  return "CODE128" as const;
}

export const BarcodePreviewModal = ({
  open,
  onClose,
  value,
  barcodeType,
  productName,
}: BarcodePreviewModalProps) => {
  const barcodeContainerRef = useRef<HTMLDivElement>(null);
  const trimmedValue = value.trim();
  const format = resolveBarcodeFormat(trimmedValue, barcodeType);

  const handleDownload = () => {
    const canvas = barcodeContainerRef.current?.querySelector("canvas");
    if (!canvas) return;

    const safeName = (trimmedValue || "barcode").replace(/[^a-zA-Z0-9_-]/g, "_");
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${barcodeType.toLowerCase()}-${safeName}.png`;
    link.click();
  };

  return (
    <Modal
      openState={open}
      onClose={onClose}
      className="w-[90vw] sm:w-md space-y-4"
      header={
        <ModalHeader
          icon={<ScanBarcode />}
          title="Product Barcode"
          subtitle={productName ? productName : `${barcodeType} preview`}
        />
      }
      footer={
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            onClick={handleDownload}
            disabled={!trimmedValue}
          >
            <Download className="size-4" />
            Download image
          </Button>
        </ModalFooter>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <span>Type:</span>
            <Badge variant="primary">{barcodeType}</Badge>
          </div>
          <span className="font-mono">Format: {format}</span>
        </div>

        <div
          ref={barcodeContainerRef}
          className="flex min-h-40 items-center justify-center overflow-x-auto rounded-xl border border-border p-4"
          style={{ backgroundColor: "#ffffff" }}
        >
          {trimmedValue ? (
            <Barcode
              value={trimmedValue}
              format={format}
              renderer="canvas"
              width={2}
              height={88}
              fontSize={16}
              margin={12}
              background="#ffffff"
              lineColor="#000000"
            />
          ) : null}
        </div>
      </div>
    </Modal>
  );
};
