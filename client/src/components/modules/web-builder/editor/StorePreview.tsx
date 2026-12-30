import { useState } from "react";
import { MonitorSmartphone, MonitorX, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import {
  WebStorePreviewDto,
  WebStorePreviewStatus,
} from "@/types/dto/webBuilderDto";
import { PreviewBrowser } from "./PreviewBrowser";

const PLACEHOLDERS = {
  NOT_SET_UP: {
    icon: <MonitorSmartphone />,
    title: "No preview yet",
    description: "Your store appears here once it is set up.",
  },
  [WebStorePreviewStatus.STOPPED]: {
    icon: <MonitorSmartphone />,
    title: "The preview is not running",
    description: "It also starts after each completed request.",
  },
  [WebStorePreviewStatus.STARTING]: {
    icon: <Spinner />,
    title: "Preparing your preview",
    description: "This usually takes about a minute.",
  },
  [WebStorePreviewStatus.FAILED]: {
    icon: <MonitorX />,
    title: "The preview could not be loaded",
    description: "Try to show it again.",
  },
};

/** The running store next to the chat. */
export function StorePreview({
  preview,
  onShow,
  onStop,
}: {
  preview: WebStorePreviewDto | null;
  onShow: () => Promise<void>;
  onStop: () => Promise<void>;
}) {
  const [isSending, setIsSending] = useState(false);

  const send = async (request: () => Promise<void>) => {
    setIsSending(true);
    await request();
    setIsSending(false);
  };

  if (preview?.status === WebStorePreviewStatus.RUNNING && preview.url) {
    return (
      <PreviewBrowser
        // A rebuild keeps the same address, so the key makes it load again.
        key={preview.updatedAt}
        url={preview.url}
        isStopping={isSending}
        onStop={() => send(onStop)}
      />
    );
  }

  const stopButton = (
    <Button
      variant="outline"
      size="icon"
      tooltip="Stop preview"
      aria-label="Stop preview"
      loading={isSending}
      onClick={() => send(onStop)}
    >
      <Square className="fill-current text-destructive" />
    </Button>
  );
  const showButton = (
    <Button loading={isSending} onClick={() => send(onShow)}>
      Show preview
    </Button>
  );
  const status = preview?.status ?? "NOT_SET_UP";
  const placeholder =
    status === WebStorePreviewStatus.RUNNING
      ? PLACEHOLDERS[WebStorePreviewStatus.STARTING]
      : PLACEHOLDERS[status];
  const action =
    status === WebStorePreviewStatus.STARTING ? stopButton : showButton;

  return (
    <section
      aria-label="Preview"
      className="flex h-full items-center justify-center"
    >
      <EmptyState {...placeholder} action={preview && action} />
    </section>
  );
}
