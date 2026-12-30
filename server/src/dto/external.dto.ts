import { pick } from "../utils/pick";
import {
  CustomerResponseDto,
  CustomerSummaryResponseDto,
} from "./customer.dto";
import { BillItemDto, InvoiceResponseDto } from "./invoice.dto";
import { OrderResponseDto, OrderSummaryResponseDto } from "./order.dto";
import { ProductResponseDto, ProductSummaryResponseDto } from "./product.dto";

/*
 * Storefront responses can reach shoppers, so every mapper lists the fields it
 * exposes. A field added to an internal DTO stays private until it is listed here.
 */

const PRICE_TIER_FIELDS = ["id", "price", "quantity", "unit"] as const;

const toExternalPriceTiers = <T extends { pricePerQuantity: PriceTier[] }>(
  product: T,
) => product.pricePerQuantity.map((tier) => pick(tier, PRICE_TIER_FIELDS));

type PriceTier = ProductResponseDto["pricePerQuantity"][number];

export const toExternalProductSummaryDto = (
  product: ProductSummaryResponseDto,
) => ({
  ...pick(product, [
    "id",
    "name",
    "slug",
    "sku",
    "shortDescription",
    "thumbnailUrl",
    "price",
    "mrp",
    "totalStock",
    "stockUnit",
    "unitGroups",
    "stockStatus",
    "averageRating",
    "reviewCount",
    "createdAt",
    "categories",
    "collections",
  ]),
  pricePerQuantity: toExternalPriceTiers(product),
});

export const toExternalProductDto = (product: ProductResponseDto) => ({
  ...pick(product, [
    "id",
    "storeId",
    "name",
    "slug",
    "sku",
    "gtin",
    "barcodeType",
    "shortDescription",
    "description",
    "thumbnailImageId",
    "mrp",
    "totalStock",
    "trackInventory",
    "deliverToAllLocations",
    "stockUnit",
    "stockStatus",
    "averageRating",
    "reviewCount",
    "unitGroups",
    "variantOptions",
    "variants",
    "seo",
    "categories",
    "collections",
    "images",
    "shippingProfiles",
    "createdAt",
    "updatedAt",
  ]),
  pricePerQuantity: toExternalPriceTiers(product),
});

export const toExternalCustomerDto = (customer: CustomerResponseDto) =>
  pick(customer, [
    "id",
    "storeId",
    "name",
    "phoneNumber",
    "email",
    "address",
    "totalDue",
    "advance",
    "createdAt",
    "updatedAt",
    "totalInvoices",
    "dueCount",
  ]);

const toExternalOrderCustomerDto = (customer?: CustomerSummaryResponseDto) =>
  customer && pick(customer, ["id", "name", "phoneNumber", "address", "email"]);

const toExternalBillItemDto = (item: BillItemDto) => ({
  ...pick(item, [
    "id",
    "productName",
    "variantId",
    "variantTitle",
    "variantOptions",
    "netQuantity",
    "totalPrice",
    "stockUnit",
  ]),
  product:
    item.product && pick(item.product, ["id", "name", "sku", "stockUnit"]),
  pricePerQuantity:
    item.pricePerQuantity &&
    pick(item.pricePerQuantity as PriceTier, PRICE_TIER_FIELDS),
});

const toExternalInvoiceDto = (invoice: InvoiceResponseDto) => ({
  ...pick(invoice, [
    "id",
    "storeId",
    "customerId",
    "purpose",
    "invoiceNumber",
    "issueDate",
    "subTotal",
    "total",
    "discountAmount",
    "discountPercent",
    "taxAmount",
    "taxRate",
    "dueAmount",
    "paidAmount",
    "roundupTotal",
    "note",
    "status",
    "paymentStatus",
    "paymentMethod",
    "paymentReference",
    "createdAt",
    "updatedAt",
  ]),
  customer: toExternalOrderCustomerDto(invoice.customer),
  billItems: invoice.billItems.map(toExternalBillItemDto),
});

export const toExternalOrderSummaryDto = (order: OrderSummaryResponseDto) => ({
  ...pick(order, [
    "id",
    "storeId",
    "orderNumber",
    "customerId",
    "invoiceId",
    "status",
    "subtotal",
    "taxAmount",
    "discountAmount",
    "shippingAmount",
    "totalAmount",
    "orderDate",
    "extraData",
    "eventLogs",
    "createdAt",
    "updatedAt",
  ]),
  customer: toExternalOrderCustomerDto(order.customer),
});

export const toExternalOrderDto = (order: OrderResponseDto) => ({
  ...toExternalOrderSummaryDto(order),
  ...pick(order, ["couponId", "coupon", "address"]),
  invoice: order.invoice && toExternalInvoiceDto(order.invoice),
});
