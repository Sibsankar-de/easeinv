import type { Metadata } from "next";
import { CheckoutView } from "@/components/modules/checkout-view";

export const metadata: Metadata = { title: "Buy Now" };

export default function BuyNowCheckoutPage() {
  return <CheckoutView mode="buy-now" />;
}
