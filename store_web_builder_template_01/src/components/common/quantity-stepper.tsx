"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type CartItem, getMaxQuantity, useCart } from "@/context/cart-context";
import { cn } from "@/lib/utils";

interface QuantityStepperProps {
  item: CartItem;
  /** Changes the cart line by default. */
  onChange?: (quantity: number) => void;
  min?: number;
  className?: string;
}

/** Changes the quantity of an item. A cart line is removed when it reaches zero. */
export function QuantityStepper({ item, onChange, min = 0, className }: QuantityStepperProps) {
  const { updateQuantity } = useCart();
  const handleChange = onChange ?? ((quantity: number) => updateQuantity(item.id, quantity));

  return (
    <div
      role="group"
      aria-label={`Quantity of ${item.product.title}`}
      className={cn(
        "flex h-8 w-fit items-center justify-between rounded-lg border border-border/80 bg-background",
        className
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        className="aspect-square h-full w-auto"
        disabled={item.quantity <= min}
        onClick={() => handleChange(item.quantity - 1)}
        aria-label={item.quantity > 1 || min > 0 ? "Decrease quantity" : "Remove from bag"}
      >
        <Minus className="size-3.5" />
      </Button>
      <span aria-live="polite" className="min-w-8 text-center font-mono text-sm font-semibold">
        {item.quantity}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="aspect-square h-full w-auto"
        disabled={item.quantity >= getMaxQuantity(item)}
        onClick={() => handleChange(item.quantity + 1)}
        aria-label="Increase quantity"
      >
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}
