"use client";

import * as React from "react";
import type { ProductDTO, ProductVariantDTO } from "@/types";
import { toast } from "sonner";

export interface CartItem {
  id: string;
  product: ProductDTO;
  variant?: ProductVariantDTO;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  /** Adds one piece. A product that is already in the cart with this variant stays as it is. */
  addItem: (product: ProductDTO, variant?: ProductVariantDTO) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  /** Product of the Buy Now checkout. It is never part of the cart. */
  buyNowItem: CartItem | null;
  setBuyNowItem: (item: CartItem | null) => void;
  /** False until the saved cart is read, while it only looks empty. */
  isReady: boolean;
  itemCount: number;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
}

const CartContext = React.createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY = "store_cart_v1";
/** Kept per tab, so that it survives a reload and the sign-in redirect. */
const BUY_NOW_STORAGE_KEY = "store_buy_now_v1";

export const getCartItemId = (productId: string, variantId?: string): string =>
  variantId ? `${productId}-${variantId}` : productId;

/** Products without stock tracking are available while their stock is zero. */
export const getMaxQuantity = ({ product, variant }: Pick<CartItem, "product" | "variant">): number => {
  const stock = variant ? variant.stock : product.stockQuantity;
  return stock > 0 ? stock : Infinity;
};

function readSavedItems(): CartItem[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? (saved as CartItem[]) : [];
  } catch {
    return [];
  }
}

function readSavedBuyNowItem(): CartItem | null {
  try {
    return JSON.parse(sessionStorage.getItem(BUY_NOW_STORAGE_KEY) ?? "null") as CartItem | null;
  } catch {
    return null;
  }
}

export const getItemPrice = ({ product, variant }: Pick<CartItem, "product" | "variant">): number =>
  variant ? variant.price : product.price;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [buyNowItem, setBuyNowItem] = React.useState<CartItem | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [isMounted, setIsMounted] = React.useState(false);

  // Initialize from localStorage on mount (SSR safe)
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
    setItems(readSavedItems());
    setBuyNowItem(readSavedBuyNowItem());

    // Keeps the cart the same in all open tabs, which would otherwise overwrite each other.
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) setItems(readSavedItems());
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Save to localStorage when items update
  React.useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items, isMounted]);

  React.useEffect(() => {
    if (!isMounted) return;
    try {
      sessionStorage.setItem(BUY_NOW_STORAGE_KEY, JSON.stringify(buyNowItem));
    } catch {
      // Ignore storage errors
    }
  }, [buyNowItem, isMounted]);

  const addItem = React.useCallback(
    (product: ProductDTO, variant?: ProductVariantDTO) => {
      const id = getCartItemId(product.id, variant?.id);
      setItems((prev) =>
        prev.some((item) => item.id === id)
          ? prev
          : [...prev, { id, product, variant, quantity: 1 }]
      );
      toast.success("Added to bag", {
        description: variant ? `${product.title} (${variant.title})` : product.title,
      });
    },
    []
  );

  const removeItem = React.useCallback((itemId: string) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
    toast.info("Item removed from cart");
  }, []);

  const updateQuantity = React.useCallback((itemId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.id !== itemId));
      return;
    }
    setItems((prev) =>
      prev.map((item) => 
        item.id === itemId
          ? { ...item, quantity: Math.min(quantity, getMaxQuantity(item)) }
          : item
      )
    );
  }, []);

  const clearCart = React.useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = React.useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = React.useMemo(
    () =>
      items.reduce((sum, item) => sum + getItemPrice(item) * item.quantity, 0),
    [items]
  );

  const shipping = 0;
  const tax = 0;
  const total = subtotal;

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        buyNowItem,
        setBuyNowItem,
        isReady: isMounted,
        itemCount,
        subtotal,
        shipping,
        tax,
        total,
        isDrawerOpen,
        setIsDrawerOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = React.useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
