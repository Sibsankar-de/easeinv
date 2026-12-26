import { MonitorSmartphone } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

/** Place of the running store next to the chat. */
export function StorePreview() {
  return (
    <section
      aria-label="Preview"
      className="flex h-full items-center justify-center"
    >
      <EmptyState
        icon={<MonitorSmartphone />}
        title="Live preview is coming soon"
        description="You will see your store here while you work on it."
      />
    </section>
  );
}
