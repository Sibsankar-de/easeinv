"use client";

import { useCurrency } from "@/context/currency-context";

interface PriceProps {
  amount: number;
  className?: string;
}

export function Price({ amount, className }: PriceProps) {
  const { format } = useCurrency();
  return <span className={className}>{format(amount)}</span>;
}
