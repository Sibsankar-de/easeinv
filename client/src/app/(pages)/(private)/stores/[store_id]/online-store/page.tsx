import type { Metadata } from "next";
import { OnlineStoreView } from "@/components/modules/web-builder/OnlineStoreView";

export const metadata: Metadata = {
  title: "Online store",
  description: "Set up your online store and see how it is doing.",
};

export default function OnlineStorePage() {
  return <OnlineStoreView />;
}
