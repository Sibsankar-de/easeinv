"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { startNavigation } from "@/lib/page-progress";
import type { ProductDTO, ProductVariantDTO } from "@/types";
import { QuantityStepper } from "@/components/common/quantity-stepper";
import { getCartItemId, useCart } from "@/context/cart-context";
import { useCurrency } from "@/context/currency-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingBag, ArrowRight, ShieldCheck, Truck, RotateCcw } from "lucide-react";

interface ProductPurchasePanelProps {
  product: ProductDTO;
  currencySymbol?: string;
}

export function ProductPurchasePanel({
  product,
}: ProductPurchasePanelProps) {
  const router = useRouter();
  const { items, addItem, setBuyNowItem } = useCart();
  const { format } = useCurrency();
  const [selectedVariant, setSelectedVariant] = React.useState<ProductVariantDTO | undefined>(
    product.variants.find((variant) => variant.isAvailable) ?? product.variants[0]
  );
  const cartItemId = getCartItemId(product.id, selectedVariant?.id);
  const cartItem = items.find((item) => item.id === cartItemId);
  const isAvailable = selectedVariant ? selectedVariant.isAvailable : product.isAvailable;

  const currentPrice = selectedVariant ? selectedVariant.price : product.price;
  const currentCompareAtPrice = selectedVariant
    ? selectedVariant.compareAtPrice
    : product.compareAtPrice;

  const discountPercent =
    currentCompareAtPrice && currentCompareAtPrice > currentPrice
      ? Math.round(((currentCompareAtPrice - currentPrice) / currentCompareAtPrice) * 100)
      : null;

  const handleBuyNow = () => {
    setBuyNowItem({
      id: cartItemId,
      product,
      variant: selectedVariant,
      quantity: cartItem?.quantity ?? 1,
    });
    startNavigation();
    router.push("/checkout/buy-now");
  };

  return (
    <div className="space-y-6">
      {/* Price Header */}
      <div className="flex flex-col gap-1 pb-4 border-b border-border/60">
        <div className="flex items-baseline gap-3">
          <span className="text-3xl font-extrabold tracking-tight text-foreground font-mono">
            {format(currentPrice)}
          </span>
          {currentCompareAtPrice && (
            <span className="text-lg text-muted-foreground line-through font-mono">
              {format(currentCompareAtPrice)}
            </span>
          )}
          {discountPercent && (
            <Badge variant="destructive" className="text-xs font-semibold">
              Save {discountPercent}%
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Taxes and shipping calculated at checkout • Secure Checkout
        </p>
      </div>

      {/* Variant Selector (if available) */}
      {product.variants.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs">
            <span className="font-semibold uppercase tracking-wider text-muted-foreground">
              Select Variant
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => {
              const isSelected = selectedVariant?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariant(v)}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-all ${
                    isSelected
                      ? "border-foreground bg-foreground text-background shadow-xs font-semibold"
                      : "border-border/80 bg-card hover:border-foreground/50 text-foreground"
                  }`}
                >
                  <span>{v.title}</span>
                  {v.price !== product.price && (
                    <span className="ml-1.5 opacity-80 font-mono">
                      ({format(v.price)})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        {cartItem ? (
          <QuantityStepper item={cartItem} className="h-11 w-full flex-1" />
        ) : (
          <Button
            size="lg"
            onClick={() => addItem(product, selectedVariant)}
            disabled={!isAvailable}
            className="flex-1 gap-2 font-semibold h-11"
          >
            <ShoppingBag className="size-4" />
            <span>{isAvailable ? "Add to Bag" : "Out of Stock"}</span>
          </Button>
        )}
        <Button
          size="lg"
          variant="outline"
          onClick={handleBuyNow}
          disabled={!isAvailable}
          className="flex-1 gap-2 border-foreground/30 hover:border-foreground font-semibold h-11"
        >
          <span>Buy Now</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {/* Micro-Perks / Trust Strip */}
      <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 text-foreground">
          <Truck className="size-4 text-emerald-600" />
          <span className="font-medium">
            Free express delivery on orders over {format(100)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-foreground">
          <ShieldCheck className="size-4 text-brand" />
          <span className="font-medium">Encrypted & secure checkout guarantee</span>
        </div>
        <div className="flex items-center gap-2 text-foreground">
          <RotateCcw className="size-4 text-amber-600" />
          <span className="font-medium">30-day hassle-free return policy</span>
        </div>
      </div>
    </div>
  );
}
