"use client";

import * as React from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { CartProvider } from "@/context/cart-context";
import { CurrencyProvider } from "@/context/currency-context";

interface AppProvidersProps {
  storeCurrency?: string;
  children: React.ReactNode;
}

export function AppProviders({ storeCurrency = "USD", children }: AppProvidersProps) {
  return (
    <CurrencyProvider storeCurrency={storeCurrency}>
      <CartProvider>
        <TooltipProvider>
          {children}
          <Toaster position="bottom-right" richColors />
        </TooltipProvider>
      </CartProvider>
    </CurrencyProvider>
  );
}
