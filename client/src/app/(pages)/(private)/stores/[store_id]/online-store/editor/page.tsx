import type { Metadata } from "next";
import { StoreEditorView } from "@/components/modules/web-builder/StoreEditorView";

export const metadata: Metadata = {
  title: "Store editor",
  description: "Request changes to your online store and follow their progress.",
};

export default function StoreEditorPage() {
  return <StoreEditorView />;
}
