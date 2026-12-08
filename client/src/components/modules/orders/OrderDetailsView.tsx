"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchOrderByIdThunk,
  selectOrderState,
  clearCurrentOrder,
} from "@/store/features/orderSlice";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { OrderStatusChangeModal } from "./OrderStatusChangeModal";
import { OrderDeleteModal } from "./OrderDeleteModal";
import { InvoiceViewModal } from "../invoices/InvoiceViewModal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateStr } from "@/utils/formatDate";
import { OrderStatus } from "@/types/dto/orderDto";
import {
  ArrowLeft,
  User,
  Phone,
  Mail,
  MapPin,
  Truck,
  FileText,
  SlidersHorizontal,
  Trash2,
  Ticket,
  Printer,
  Calendar,
  AlertCircle,
  ExternalLink,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import Link from "next/link";
import { AppDispatch } from "@/store/store";

export const OrderDetailsView: React.FC = () => {
  const { store_id: storeId, order_id: orderId } = useParams() as {
    store_id: string;
    order_id: string;
  };
  const { navigate } = useStoreNavigation();
  const dispatch = useDispatch<AppDispatch>();

  const {
    data: { currentOrder },
    getStatus,
  } = useSelector(selectOrderState);

  const {
    data: { currencySymbol },
  } = useSelector(selectCurrentStoreState);

  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isInvoiceViewOpen, setIsInvoiceViewOpen] = useState(false);

  useEffect(() => {
    if (storeId && orderId) {
      dispatch(fetchOrderByIdThunk({ storeId, orderId }));
    }
    return () => {
      dispatch(clearCurrentOrder());
    };
  }, [dispatch, storeId, orderId]);

  if (getStatus === "loading" && !currentOrder) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="bg-card rounded-xl p-6 space-y-4 ring-1 ring-foreground/10">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-96" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!currentOrder) {
    return (
      <div className="text-center py-16 bg-card rounded-xl p-8 ring-1 ring-foreground/10">
        <ShoppingBag className="w-12 h-12 text-muted-foreground/80 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-foreground">Order not found</h2>
        <p className="text-muted-foreground mt-2">
          The order you are looking for does not exist or has been removed.
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => navigate("/orders")}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Orders
        </Button>
      </div>
    );
  }

  const extraData = currentOrder.extraData || {};
  const shippingAddress =
    currentOrder.address || extraData.shipping_address || null;
  const isCompleted = currentOrder.status === OrderStatus.COMPLETED;
  const isRejected = currentOrder.status === OrderStatus.REJECTED;

  const billItems = currentOrder.invoice?.billItems || [];

  return (
    <div className="space-y-6">
      {/* Main Order Header Card */}
      <div className="bg-card rounded-xl p-6 shadow-xs ring-1 ring-foreground/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground">
                Order #{currentOrder.orderNumber}
              </h1>
              <OrderStatusBadge status={currentOrder.status} />
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-muted-foreground/80" />
                <span>Placed on {formatDateStr(currentOrder.orderDate).dateStr}</span>
              </div>
              {currentOrder.coupon && (
                <div className="flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-primary" />
                  <Badge variant="primary" className="normal-case">
                    Coupon: {currentOrder.coupon.code}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              onClick={() => setIsStatusModalOpen(true)}
              className="flex items-center gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Update Status
            </Button>

            {currentOrder.invoice && (
              <Button
                variant="outline"
                onClick={() => setIsInvoiceViewOpen(true)}
                className="flex items-center gap-2 text-foreground/80"
              >
                <Printer className="w-4 h-4" />
                View Invoice
              </Button>
            )}

            {!isCompleted && (
              <Button
                variant="danger"
                onClick={() => setIsDeleteModalOpen(true)}
                className="flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* 3-Column Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Customer Details */}
        <Card className="block space-y-4 p-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground text-sm">Customer Details</h3>
            </div>
            {currentOrder.customerId && (
              <Link
                href={`/stores/${storeId}/customers/${currentOrder.customerId}`}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                Profile <ExternalLink className="w-3 h-3" />
              </Link>
            )}
          </div>

          {currentOrder.customer ? (
            <div className="space-y-2.5 text-sm">
              <div className="font-medium text-foreground">
                {currentOrder.customer.name}
              </div>
              {currentOrder.customer.phoneNumber && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground/80 shrink-0" />
                  <span>{currentOrder.customer.phoneNumber}</span>
                </div>
              )}
              {currentOrder.customer.email && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="w-3.5 h-3.5 text-muted-foreground/80 shrink-0" />
                  <span>{currentOrder.customer.email}</span>
                </div>
              )}
              {currentOrder.customer.address && (
                <div className="flex items-start gap-2 text-muted-foreground">
                  <MapPin className="w-3.5 h-3.5 text-muted-foreground/80 shrink-0 mt-0.5" />
                  <span>{currentOrder.customer.address}</span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground/80 text-sm italic">No customer profile linked.</p>
          )}
        </Card>

        {/* Shipping & Delivery Info */}
        <Card className="block space-y-4 p-5">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Truck className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-foreground text-sm">Delivery & Tracking</h3>
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <span className="text-xs text-muted-foreground block mb-0.5">Delivery Reference</span>
              {extraData.delivery_reference ? (
                <span className="font-semibold text-foreground font-mono text-sm">
                  {extraData.delivery_reference}
                </span>
              ) : (
                <span className="text-muted-foreground/80 italic text-xs">Not dispatched yet</span>
              )}
            </div>

            {shippingAddress && (
              <div>
                <span className="text-xs text-muted-foreground block mb-1">
                  Shipping Address
                </span>
                <div className="flex items-start gap-2 text-foreground/80 bg-muted/50 p-2.5 rounded border border-border text-xs">
                  <MapPin className="w-3.5 h-3.5 text-muted-foreground/80 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">
                      {shippingAddress.addressLine}
                    </p>
                    <p className="text-muted-foreground">
                      {[
                        shippingAddress.city,
                        shippingAddress.state,
                        shippingAddress.pincode,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {shippingAddress.country && (
                      <p className="text-muted-foreground">{shippingAddress.country}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {extraData.note && (
              <div>
                <span className="text-xs text-muted-foreground block mb-0.5">Instructions / Note</span>
                <p className="text-foreground/80 bg-muted/50 p-2.5 rounded border border-border text-xs">
                  {extraData.note}
                </p>
              </div>
            )}

            {isRejected && extraData.rejection_reason && (
              <div>
                <span className="text-xs text-destructive font-medium block mb-0.5">
                  Rejection Reason
                </span>
                <p className="text-destructive bg-destructive/5 p-2.5 rounded border border-destructive/20 text-xs">
                  {extraData.rejection_reason}
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Linked Invoice */}
        <Card className="block space-y-4 p-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground text-sm">Linked Invoice</h3>
            </div>
            {currentOrder.invoice && (
              <Badge
                variant={currentOrder.invoice.status === "ISSUED" ? "success" : "warning"}
                className="text-[10px]"
              >
                {currentOrder.invoice.status}
              </Badge>
            )}
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <span className="text-xs text-muted-foreground block mb-0.5">Invoice Number</span>
              <span className="font-semibold text-foreground">
                {currentOrder.invoice?.invoiceNumber || "Draft Invoice"}
              </span>
            </div>

            <div>
              <span className="text-xs text-muted-foreground block mb-0.5">Payment Status</span>
              <span className="font-medium text-foreground">
                {currentOrder.invoice?.dueAmount && currentOrder.invoice.dueAmount > 0
                  ? `Due (${currencySymbol}${currentOrder.invoice.dueAmount.toFixed(2)})`
                  : "Paid"}
              </span>
            </div>

            {currentOrder.invoice && (
              <Button
                variant="outline"
                className="w-full mt-2 justify-center text-xs py-1.5"
                onClick={() => setIsInvoiceViewOpen(true)}
              >
                Preview Invoice Document
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Order Items Table & Financial Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ordered Items Table */}
        <div className="lg:col-span-2">
          <Card className="block gap-0 p-0">
            <div className="p-4 border-b border-border bg-muted/50 flex items-center justify-between">
              <h3 className="font-semibold text-foreground text-sm">Ordered Items</h3>
              <span className="text-xs text-muted-foreground">
                {billItems.length} item{billItems.length !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                  <tr>
                    <th scope="col" className="px-4 py-3">Product</th>
                    <th scope="col" className="px-4 py-3 text-center">Unit</th>
                    <th scope="col" className="px-4 py-3 text-center">Qty</th>
                    <th scope="col" className="px-4 py-3 text-right">Price</th>
                    <th scope="col" className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {billItems.map((item, idx) => {
                    const unitPrice =
                      item.netQuantity > 0
                        ? (item.totalPrice / item.netQuantity).toFixed(2)
                        : item.totalPrice.toFixed(2);

                    return (
                      <tr key={item.id || idx} className="hover:bg-muted/50 transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-foreground">
                            {item.product?.name || "Product"}
                          </div>
                          {item.product?.sku && (
                            <div className="text-xs text-muted-foreground">SKU: {item.product.sku}</div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center text-muted-foreground">
                          {item.stockUnit}
                        </td>
                        <td className="px-4 py-3.5 text-center font-medium text-foreground">
                          {item.netQuantity}
                        </td>
                        <td className="px-4 py-3.5 text-right text-muted-foreground">
                          {currencySymbol}
                          {unitPrice}
                        </td>
                        <td className="px-4 py-3.5 text-right font-medium text-foreground">
                          {currencySymbol}
                          {item.totalPrice?.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}

                  {billItems.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-muted-foreground/80 italic">
                        No bill items found for this order.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Financial Summary Breakdown */}
        <div>
          <Card className="block space-y-4 p-5">
            <h3 className="font-semibold text-foreground text-sm border-b border-border pb-3">
              Payment Breakdown
            </h3>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>
                  {currencySymbol}
                  {currentOrder.subtotal?.toFixed(2)}
                </span>
              </div>

              {currentOrder.discountAmount > 0 && (
                <div className="flex items-center justify-between text-success">
                  <span className="flex items-center gap-1.5">
                    Discount
                    {currentOrder.coupon && (
                      <span className="text-[11px] bg-success/5 text-success px-1.5 py-0.5 rounded border border-success/20">
                        {currentOrder.coupon.code}
                      </span>
                    )}
                  </span>
                  <span>
                    -{currencySymbol}
                    {currentOrder.discountAmount.toFixed(2)}
                  </span>
                </div>
              )}

              {currentOrder.taxAmount > 0 && (
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Taxes & GST</span>
                  <span>
                    +{currencySymbol}
                    {currentOrder.taxAmount.toFixed(2)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-muted-foreground">
                <span>Shipping & Delivery</span>
                <span>
                  {currentOrder.shippingAmount > 0
                    ? `+${currencySymbol}${currentOrder.shippingAmount.toFixed(2)}`
                    : "Free"}
                </span>
              </div>

              <div className="border-t border-border pt-3 flex items-center justify-between font-bold text-foreground text-base">
                <span>Total Amount</span>
                <span>
                  {currencySymbol}
                  {currentOrder.totalAmount?.toFixed(2)}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <OrderStatusChangeModal
        openState={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        order={currentOrder}
        onSuccess={() => {
          if (storeId && orderId) {
            dispatch(fetchOrderByIdThunk({ storeId, orderId }));
          }
        }}
      />

      <OrderDeleteModal
        openState={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        order={currentOrder}
        onSuccess={() => navigate("/orders")}
      />

      {currentOrder.invoice && (
        <InvoiceViewModal
          openState={isInvoiceViewOpen}
          onClose={() => setIsInvoiceViewOpen(false)}
          invoice={currentOrder.invoice}
          invoiceId={currentOrder.invoiceId}
          fetchInvoice={true}
        />
      )}
    </div>
  );
};
