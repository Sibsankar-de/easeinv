import type { Metadata } from "next";
import { CheckoutView } from "@/components/modules/checkout-view";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return <CheckoutView mode="cart" />;
}
