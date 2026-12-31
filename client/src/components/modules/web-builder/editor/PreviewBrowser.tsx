import { usePreviewFrame } from "@/hooks/use-preview-frame";
import { PreviewToolbar } from "./PreviewToolbar";

/** A running store with its browser controls. */
export function PreviewBrowser({
  url,
  isStopping,
  onStop,
}: {
  url: string;
  isStopping: boolean;
  onStop: () => void;
}) {
  const frame = usePreviewFrame(url);

  return (
    <section aria-label="Preview" className="flex h-full flex-col">
      <PreviewToolbar frame={frame} isStopping={isStopping} onStop={onStop} />
      <iframe
        key={frame.frameId}
        {...frame.frameProps}
        title="Store preview"
        sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
        className="min-h-0 w-full flex-1 border-0"
      />
    </section>
  );
}
