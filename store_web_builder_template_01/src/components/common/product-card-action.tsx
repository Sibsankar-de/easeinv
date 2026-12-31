"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { QuantityStepper } from "@/components/common/quantity-stepper";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import { startNavigation } from "@/lib/page-progress";
import type { ProductDTO } from "@/types";

export function ProductCardAction({ product }: { product: ProductDTO }) {
  const router = useRouter();
  const { items, addItem } = useCart();
  const [isAdding, setIsAdding] = React.useState(false);
  const lines = items.filter((item) => item.product.id === product.id);

  if (lines.length === 1) return <QuantityStepper item={lines[0]} />;
  if (lines.length > 1) {
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    return (
      <Link href="/cart" className={buttonVariants({ variant: "outline", size: "sm", className: "h-8 text-xs" })}>
        {count} in Bag
      </Link>
    );
  }

  // Product lists do not tell whether a product has variants, and one must be chosen.
  const handleAdd = async () => {
    setIsAdding(true);
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.slug)}`);
      if (!response.ok) throw new Error(`Product lookup failed: ${response.status}`);
      const details = (await response.json()) as ProductDTO;
      if (details.variants.length > 0) {
        startNavigation();
        router.push(`/product/${product.slug}`);
        return;
      }
      addItem(details);
    } catch {
      toast.error("This product could not be added. Please try again.");
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Button
      size="sm"
      onClick={handleAdd}
      disabled={isAdding || !product.isAvailable}
      className="h-8 gap-1.5 text-xs font-medium"
    >
      <ShoppingBag className="size-3.5" />
      <span>{product.isAvailable ? "Add to Bag" : "Out of Stock"}</span>
    </Button>
  );
}
