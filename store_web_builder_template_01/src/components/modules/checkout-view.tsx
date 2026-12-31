"use client";

import * as React from "react";
import Link from "next/link";
import { type CartItem, getItemPrice, useCart } from "@/context/cart-context";
import { useCurrency } from "@/context/currency-context";
import type {
  EaseinvCalculateShippingResponseDTO,
  EaseinvDeliverabilityResponseDTO,
  EaseinvOrderResponseDTO,
  EaseinvVerifyCouponResponseDTO,
} from "@/types";
import { QuantityStepper } from "@/components/common/quantity-stepper";
import { StoreImage } from "@/components/common/store-image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import {
  Lock,
  ArrowLeft,
  CheckCircle2,
  Truck,
  AlertCircle,
  Tag,
  User,
  X,
} from "lucide-react";

interface SessionState {
  loading: boolean;
  authenticated: boolean;
  customer: {
    id: string;
    name: string;
    email: string;
    phoneNumber?: string;
    address?: string;
  } | null;
}

interface CheckoutViewProps {
  /** `cart` orders the whole cart; `buy-now` orders one product and leaves the cart as it is. */
  mode: "cart" | "buy-now";
}

export function CheckoutView({ mode }: CheckoutViewProps) {
  const { items: cartItems, clearCart, buyNowItem, setBuyNowItem, isReady } = useCart();
  const isBuyNow = mode === "buy-now";
  const items = isBuyNow ? (buyNowItem ? [buyNowItem] : []) : cartItems;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + getItemPrice(item) * item.quantity, 0);
  const returnHref = isBuyNow && buyNowItem ? `/product/${buyNowItem.product.slug}` : "/cart";
  const { format, formatStoreAmount, isConverted, storeCurrency } =
    useCurrency();

  const [session, setSession] = React.useState<SessionState>({
    loading: true,
    authenticated: false,
    customer: null,
  });

  const [formData, setFormData] = React.useState({
    addressLine: "",
    city: "",
    state: "",
    pincode: "",
    country: "",
    couponCode: "",
    note: "",
  });

  const [shippingResult, setShippingResult] =
    React.useState<EaseinvCalculateShippingResponseDTO | null>(null);
  const [deliverabilityIssues, setDeliverabilityIssues] = React.useState<
    string[]
  >([]);
  const [isCalculatingShipping, setIsCalculatingShipping] =
    React.useState(false);
  const [appliedCoupon, setAppliedCoupon] =
    React.useState<EaseinvVerifyCouponResponseDTO | null>(null);
  const [couponError, setCouponError] = React.useState<string | null>(null);
  const [isVerifyingCoupon, setIsVerifyingCoupon] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [orderError, setOrderError] = React.useState<string | null>(null);
  const [createdOrder, setCreatedOrder] =
    React.useState<EaseinvOrderResponseDTO | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            customer?: SessionState["customer"];
          } | null
        ) => {
          if (!active) return;
          setSession({
            loading: false,
            authenticated: Boolean(data?.authenticated),
            customer: data?.customer ?? null,
          });
          if (data?.customer?.address) {
            setFormData((prev) =>
              prev.addressLine ? prev : { ...prev, addressLine: data.customer?.address ?? "" }
            );
          }
        }
      )
      .catch(() => {
        if (!active) return;
        setSession({ loading: false, authenticated: false, customer: null });
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "couponCode") {
      setCouponError(null);
      if (
        appliedCoupon &&
        value.trim().toUpperCase() !== appliedCoupon.coupon.code.toUpperCase()
      ) {
        setAppliedCoupon(null);
      }
      return;
    }
    if (name !== "note") {
      setShippingResult(null);
      setDeliverabilityIssues([]);
    }
  };

  const handleApplyCoupon = async () => {
    const code = formData.couponCode.trim();
    if (!code) {
      setCouponError("Please enter a coupon code.");
      return;
    }
    if (items.length === 0) {
      setCouponError("Your bag is empty.");
      return;
    }

    setIsVerifyingCoupon(true);
    setCouponError(null);

    try {
      const response = await fetch("/api/orders/verify-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          couponCode: code,
          items: items.map((item) => ({
            productId: item.product.id,
            netQuantity: item.quantity,
            ...(item.variant ? { variantId: item.variant.id } : {}),
          })),
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setAppliedCoupon(null);
        throw new Error(
          (payload as { message?: string } | null)?.message ??
            "Invalid coupon code."
        );
      }

      const verified = payload as EaseinvVerifyCouponResponseDTO;
      setAppliedCoupon(verified);
      setFormData((prev) => ({ ...prev, couponCode: verified.coupon.code }));
      toast.success(`Coupon ${verified.coupon.code} applied.`, {
        description: `You save ${format(verified.discountAmount)}.`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to verify coupon.";
      setCouponError(message);
      toast.error(message);
    } finally {
      setIsVerifyingCoupon(false);
    }
  };

  const handleBuyNowQuantity = (item: CartItem, quantity: number) => {
    setBuyNowItem({ ...item, quantity });
    // Both were calculated for the previous quantity.
    setShippingResult(null);
    setAppliedCoupon(null);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
    setFormData((prev) => ({ ...prev, couponCode: "" }));
  };

  const handleCalculateShipping = async () => {
    if (!formData.addressLine.trim() || !formData.country.trim()) {
      toast.error("Please enter your street address and country first.");
      return;
    }

    setIsCalculatingShipping(true);
    setDeliverabilityIssues([]);

    try {
      const uniqueProductIds = Array.from(
        new Set(items.map((item) => item.product.id))
      );

      const [shippingRes, ...deliverabilityResponses] = await Promise.all([
        fetch("/api/shipping/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shippingAddress: {
              addressLine: formData.addressLine.trim(),
              city: formData.city.trim(),
              state: formData.state.trim(),
              pincode: formData.pincode.trim(),
              country: formData.country.trim(),
            },
            subtotal,
            productIds: uniqueProductIds,
          }),
        }),
        ...uniqueProductIds.map((productId) =>
          fetch("/api/shipping/deliverability", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId,
              addressLine: formData.addressLine.trim(),
              city: formData.city.trim(),
              state: formData.state.trim(),
              pincode: formData.pincode.trim(),
              country: formData.country.trim(),
            }),
          })
        ),
      ]);

      if (!shippingRes.ok) {
        const err = (await shippingRes.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(err?.message ?? "Could not calculate shipping charge.");
      }

      const calculation =
        (await shippingRes.json()) as EaseinvCalculateShippingResponseDTO;
      setShippingResult(calculation);

      const issues: string[] = [];
      for (let i = 0; i < deliverabilityResponses.length; i += 1) {
        const res = deliverabilityResponses[i];
        if (!res.ok) continue;
        const result = (await res.json()) as EaseinvDeliverabilityResponseDTO;
        if (!result.available) {
          const item = items.find((entry) => entry.product.id === result.productId);
          issues.push(
            `${item?.product.title ?? "An item"} is not deliverable to this location.`
          );
        }
      }
      setDeliverabilityIssues(issues);

      if (issues.length > 0) {
        toast.warning("Some items may not be deliverable to this address.");
      } else {
        toast.success("Shipping charge updated.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to calculate shipping."
      );
    } finally {
      setIsCalculatingShipping(false);
    }
  };

  const handlePlaceOrder = async () => {
    setOrderError(null);

    if (!session.authenticated) {
      toast.error("Please sign in before placing your order.");
      return;
    }

    if (items.length === 0) {
      toast.error("Your bag is empty.");
      return;
    }

    if (!formData.addressLine.trim() || !formData.country.trim()) {
      setOrderError("Street address and country are required.");
      return;
    }

    if (deliverabilityIssues.length > 0) {
      setOrderError(deliverabilityIssues[0]);
      return;
    }

    setIsProcessing(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shippingAddress: {
            addressLine: formData.addressLine.trim(),
            city: formData.city.trim(),
            state: formData.state.trim(),
            pincode: formData.pincode.trim(),
            country: formData.country.trim(),
          },
          billItems: items.map((item) => ({
            productId: item.product.id,
            netQuantity: item.quantity,
            ...(item.variant ? { variantId: item.variant.id } : {}),
          })),
          couponCode:
            appliedCoupon?.coupon.code ?? (formData.couponCode.trim() || null),
          note: formData.note.trim() || undefined,
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          (payload as { message?: string } | null)?.message ??
            "Failed to place order."
        );
      }

      const order = payload as EaseinvOrderResponseDTO;
      setCreatedOrder(order);
      if (isBuyNow) setBuyNowItem(null);
      else clearCart();
      toast.success("Order placed successfully", {
        description: `Order ${order.orderNumber} has been created.`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to place order.";
      setOrderError(message);
      toast.error(message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="py-20 sm:py-28">
        <div className="mx-auto max-w-lg px-4 text-center space-y-6">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
            <CheckCircle2 className="size-8" />
          </div>

          <div className="space-y-2">
            <Badge variant="outline" className="text-xs font-mono">
              Order #{createdOrder.orderNumber}
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Order Placed Successfully
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your order has been submitted with status{" "}
              <strong className="text-foreground">{createdOrder.status}</strong>.
              {createdOrder.invoice?.paymentStatus === "UNPAID"
                ? " Payment is pending."
                : ""}
            </p>
          </div>

          <div className="rounded-xl border border-border/70 bg-card p-5 text-left text-xs space-y-2 font-mono">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Order Status:</span>
              <span className="font-semibold text-foreground uppercase">
                {createdOrder.status}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal:</span>
              <span className="text-foreground">
                {format(createdOrder.subtotal)}
              </span>
            </div>
            {createdOrder.discountAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount:</span>
                <span className="text-emerald-600">
                  -{format(createdOrder.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping:</span>
              <span className="text-foreground">
                {format(createdOrder.shippingAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax:</span>
              <span className="text-foreground">
                {format(createdOrder.taxAmount)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between pt-1">
              <span className="text-muted-foreground">Total Amount:</span>
              <span className="font-bold text-foreground">
                {format(createdOrder.totalAmount)}
              </span>
            </div>
          </div>

          <Link href="/" className={buttonVariants({ size: "lg", className: "w-full" })}>
            Return to Catalog
          </Link>
        </div>
      </div>
    );
  }

  if (isReady && items.length === 0) {
    return (
      <div className="py-20 sm:py-28">
        <div className="mx-auto max-w-md space-y-6 px-4 text-center">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Nothing to Check Out
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {isBuyNow
                ? "Choose a product and press Buy Now to order it."
                : "Add products to your bag to place an order."}
            </p>
          </div>
          <Link href="/" className={buttonVariants({ size: "lg" })}>
            Explore Collection
          </Link>
        </div>
      </div>
    );
  }

  const displayedShipping = shippingResult?.shippingAmount ?? null;
  const displayedDiscount = appliedCoupon?.discountAmount ?? 0;
  const displayedTotal =
    Math.max(subtotal - displayedDiscount, 0) + (displayedShipping ?? 0);

  return (
    <div className="py-10 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href={returnHref}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors font-medium"
          >
            <ArrowLeft className="size-3.5" />
            <span>{isBuyNow ? "Return to Product" : "Return to Bag"}</span>
          </Link>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
            <Lock className="size-3.5 text-emerald-600" />
            <span>256-Bit SSL Encrypted Checkout</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-8">
            {/* Customer Account */}
            <div className="space-y-4 rounded-2xl border border-border/70 bg-card p-6">
              <h2 className="text-base font-bold text-foreground">
                Contact Information
              </h2>
              {session.loading ? (
                <p className="text-xs text-muted-foreground">
                  Checking account session...
                </p>
              ) : session.authenticated && session.customer ? (
                <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/20 p-4 text-xs">
                  <User className="size-4 text-muted-foreground" />
                  <div>
                    <p className="font-semibold text-foreground">
                      {session.customer.name}
                    </p>
                    <p className="text-muted-foreground">
                      {session.customer.email}
                      {session.customer.phoneNumber
                        ? ` • ${session.customer.phoneNumber}`
                        : ""}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs">
                  <p className="text-muted-foreground">
                    Sign in with your email to place an order and track your purchase history.
                  </p>
                  <Link
                    href={`/sign-in?next=${encodeURIComponent(isBuyNow ? "/checkout/buy-now" : "/checkout")}`}
                    className={buttonVariants({ size: "sm" })}
                  >
                    Sign In to Continue
                  </Link>
                </div>
              )}
            </div>

            {/* Shipping Destination */}
            <div className="space-y-4 rounded-2xl border border-border/70 bg-card p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-foreground">
                  Shipping Destination
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isCalculatingShipping || items.length === 0}
                  onClick={handleCalculateShipping}
                  className="text-xs gap-1.5"
                >
                  <Truck className="size-3.5" />
                  <span>
                    {isCalculatingShipping
                      ? "Checking..."
                      : "Calculate Shipping"}
                  </span>
                </Button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="addressLine">Street Address</Label>
                  <Input
                    id="addressLine"
                    name="addressLine"
                    value={formData.addressLine}
                    onChange={handleChange}
                    placeholder="House number, street, area"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="City"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="state">State / Province</Label>
                    <Input
                      id="state"
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                      placeholder="State"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="pincode">Postal / PIN Code</Label>
                    <Input
                      id="pincode"
                      name="pincode"
                      value={formData.pincode}
                      onChange={handleChange}
                      placeholder="Postal code"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="country">Country</Label>
                    <Input
                      id="country"
                      name="country"
                      value={formData.country}
                      onChange={handleChange}
                      placeholder="Country"
                      required
                    />
                  </div>
                </div>
              </div>

              {deliverabilityIssues.length > 0 && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs">
                    {deliverabilityIssues.join(" ")}
                  </AlertDescription>
                </Alert>
              )}

              {shippingResult && deliverabilityIssues.length === 0 && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-400">
                  Shipping rate calculated
                  {shippingResult.matchedProfileName
                    ? ` (${shippingResult.matchedProfileName})`
                    : ""}
                  :{" "}
                  <span className="font-mono font-bold">
                    {shippingResult.shippingAmount === 0
                      ? "FREE"
                      : format(shippingResult.shippingAmount)}
                  </span>
                </div>
              )}
            </div>

            {/* Coupon & Order Note */}
            <div className="space-y-4 rounded-2xl border border-border/70 bg-card p-6">
              <h2 className="text-base font-bold text-foreground">
                Promo Code & Notes
              </h2>
              <div className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="couponCode">Coupon Code (Optional)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="couponCode"
                      name="couponCode"
                      value={formData.couponCode}
                      onChange={handleChange}
                      placeholder="Enter coupon code"
                      disabled={isVerifyingCoupon}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        isVerifyingCoupon ||
                        items.length === 0 ||
                        !formData.couponCode.trim()
                      }
                      onClick={handleApplyCoupon}
                      className="shrink-0 text-xs"
                    >
                      {isVerifyingCoupon ? "Checking..." : "Apply"}
                    </Button>
                  </div>
                  {couponError && (
                    <p className="text-xs text-destructive">{couponError}</p>
                  )}
                  {appliedCoupon && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                      <div className="flex items-center gap-2">
                        <Tag className="size-3.5 shrink-0" />
                        <span>
                          <strong>{appliedCoupon.coupon.code}</strong>
                          {appliedCoupon.coupon.name
                            ? ` — ${appliedCoupon.coupon.name}`
                            : ""}{" "}
                          (save{" "}
                          <span className="font-mono font-semibold">
                            {format(appliedCoupon.discountAmount)}
                          </span>
                          )
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        aria-label="Remove coupon"
                        className="rounded p-0.5 hover:bg-emerald-500/20"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="note">Order Note (Optional)</Label>
                  <Textarea
                    id="note"
                    name="note"
                    value={formData.note}
                    onChange={handleChange}
                    placeholder="Delivery instructions or notes"
                    rows={3}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Order Overview */}
          <div className="lg:col-span-5">
            <Card className="border-border/80 sticky top-24 shadow-xs">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span>Order Overview</span>
                  <span className="text-xs text-muted-foreground font-mono font-normal">
                    {itemCount} {itemCount === 1 ? "Item" : "Items"}
                  </span>
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4 pt-4 text-xs">
                {orderError && (
                  <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs">
                      {orderError}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="max-h-60 overflow-y-auto space-y-3 pr-1">
                  {items.map((item) => {
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="relative size-12 shrink-0 rounded-lg overflow-hidden border border-border/60 bg-muted/30">
                            <StoreImage
                              src={item.product.images[0]?.url}
                              alt={item.product.title}
                            />
                          </div>
                          <div>
                            <p className="font-semibold line-clamp-1">
                              {item.product.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground font-mono">
                              {isBuyNow ? "" : `Qty: ${item.quantity} `}
                              {item.variant && `${isBuyNow ? "" : "• "}${item.variant.title}`}
                            </p>
                            {isBuyNow && (
                              <QuantityStepper
                                item={item}
                                min={1}
                                onChange={(quantity) => handleBuyNowQuantity(item, quantity)}
                                className="mt-1.5"
                              />
                            )}
                          </div>
                        </div>
                        <span className="font-mono font-semibold">
                          {format(getItemPrice(item) * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="font-mono text-foreground">
                      {format(subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping</span>
                    <span className="font-mono text-foreground">
                      {displayedShipping === null
                        ? "Calculate above"
                        : displayedShipping === 0
                          ? "FREE"
                          : format(displayedShipping)}
                    </span>
                  </div>
                  {displayedDiscount > 0 && appliedCoupon && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Discount ({appliedCoupon.coupon.code})</span>
                      <span className="font-mono">
                        -{format(displayedDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax</span>
                    <span className="font-mono text-foreground">
                      Computed on order
                    </span>
                  </div>
                </div>

                <Separator />

                <div className="flex justify-between text-sm font-bold text-foreground pt-1">
                  <span>Estimated Total</span>
                  <span className="text-xl font-mono">
                    {format(displayedTotal)}
                  </span>
                </div>
                {isConverted && (
                  <p className="text-[11px] text-muted-foreground text-right">
                    Converted estimate. Order is billed in {storeCurrency} (
                    {formatStoreAmount(displayedTotal)}).
                  </p>
                )}
              </CardContent>

              <CardFooter className="pt-2">
                <Button
                  size="lg"
                  disabled={
                    isProcessing ||
                    items.length === 0 ||
                    !session.authenticated ||
                    deliverabilityIssues.length > 0
                  }
                  onClick={handlePlaceOrder}
                  className="w-full h-11 font-semibold"
                >
                  {isProcessing ? (
                    <span>Placing Order...</span>
                  ) : (
                    <span>Place Order</span>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
