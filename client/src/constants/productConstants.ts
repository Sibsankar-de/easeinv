import { BadgeVariant } from "@/components/ui/badge";
import { BarcodeType, ProductStockStatus } from "@/types/dto/productDto";
import { SelectOptionType } from "@/types/SelectType";

export const StockStatusMap = {
  [ProductStockStatus.AVAILABLE]: "In stock",
  [ProductStockStatus.LOW_STOCK]: "Low stock",
  [ProductStockStatus.OUT_OF_STOCK]: "Out of stock",
};

export const StockStatusBadgeVariantMap: Record<
  ProductStockStatus,
  BadgeVariant
> = {
  [ProductStockStatus.AVAILABLE]: "success",
  [ProductStockStatus.LOW_STOCK]: "warning",
  [ProductStockStatus.OUT_OF_STOCK]: "danger",
};

export const BarcodeTypeOptions: SelectOptionType[] = [
  { key: BarcodeType.GTIN, value: "GTIN" },
  { key: BarcodeType.UPC, value: "UPC" },
  { key: BarcodeType.EAN, value: "EAN" },
  { key: BarcodeType.BARCODE, value: "Barcode" },
];

export const BarcodeTypePlaceholderMap: Record<BarcodeType, string> = {
  [BarcodeType.GTIN]: "e.g. 8901234567890",
  [BarcodeType.UPC]: "e.g. 012345678905",
  [BarcodeType.EAN]: "e.g. 4006381333931",
  [BarcodeType.BARCODE]: "Enter barcode",
};
