import { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  RotateCw,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { usePreviewFrame } from "@/hooks/use-preview-frame";

/** Browser-like controls of the store preview. */
export function PreviewToolbar({
  frame,
  isStopping,
  onStop,
}: {
  frame: ReturnType<typeof usePreviewFrame>;
  isStopping: boolean;
  onStop: () => void;
}) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem(
      "address",
    ) as HTMLInputElement;
    if (!frame.navigate(input.value)) input.value = frame.address;
    input.blur();
  };

  return (
    <div className="flex items-center gap-1 border-b bg-card px-2 py-1.5">
      <Button
        variant="ghost"
        size="icon-sm"
        tooltip="Back"
        aria-label="Back"
        disabled={!frame.canGoBack}
        onClick={frame.goBack}
      >
        <ArrowLeft />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        tooltip="Forward"
        aria-label="Forward"
        disabled={!frame.canGoForward}
        onClick={frame.goForward}
      >
        <ArrowRight />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        tooltip="Reload"
        aria-label="Reload"
        onClick={frame.reload}
      >
        {frame.isLoading ? <Spinner /> : <RotateCw />}
      </Button>
      <form onSubmit={handleSubmit} className="mx-1 min-w-0 flex-1">
        <Input
          // Shows the new page after each navigation without tracking every keystroke.
          key={frame.address}
          name="address"
          aria-label="Page address"
          defaultValue={frame.address}
          autoComplete="off"
          spellCheck={false}
          onFocus={(event) => event.target.select()}
          className="h-7 rounded-full bg-muted px-3 md:text-xs"
        />
      </form>
      <Button
        variant="ghost"
        size="icon-sm"
        tooltip="Open in new tab"
        aria-label="Open in new tab"
        nativeButton={false}
        render={<a href={frame.address} target="_blank" rel="noreferrer" />}
      >
        <ExternalLink />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        tooltip="Stop preview"
        aria-label="Stop preview"
        loading={isStopping}
        onClick={onStop}
      >
        <Square className="fill-current text-destructive" />
      </Button>
    </div>
  );
}
