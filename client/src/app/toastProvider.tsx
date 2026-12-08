"use client";

import React from "react";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";

/**
 * Global UI providers for shadcn/ui primitives:
 *  - <TooltipProvider> — shared delay group for every <Tooltip>.
 *  - <Toaster>         — renders toasts fired through `@/utils/toast`.
 */
export const ToastProvider = ({ children }: { children: React.ReactNode }) => {
  return (
    <TooltipProvider delay={400}>
      <Toaster limit={4}>{children}</Toaster>
    </TooltipProvider>
  );
};
