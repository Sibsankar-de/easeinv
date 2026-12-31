import { useEffect, useRef, useState } from "react";

enum PreviewMessageType {
  PAGE = "page",
  LEAVING = "leaving",
}

enum PreviewCommand {
  BACK = "back",
  FORWARD = "forward",
  RELOAD = "reload",
  NAVIGATE = "navigate",
}

type PreviewPage = {
  path: string;
  canGoBack: boolean;
  canGoForward: boolean;
};

type PreviewMessage = { source?: string } & (
  | ({ type: PreviewMessageType.PAGE } & PreviewPage)
  | { type: PreviewMessageType.LEAVING }
);

const HOME_PAGE: PreviewPage = {
  path: "/",
  canGoBack: false,
  canGoForward: false,
};

/** Controls a framed store preview through the script that the preview server adds to its pages. */
export const usePreviewFrame = (url: string) => {
  const { origin } = new URL(url);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [frame, setFrame] = useState({ id: 0, src: url });
  const [page, setPage] = useState(HOME_PAGE);
  /** False while a page loads, and on error pages that do not contain the script. */
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<PreviewMessage>) => {
      const { source, origin: sender, data } = event;
      if (source !== frameRef.current?.contentWindow || sender !== origin) return;
      if (data?.source !== "store-preview") return;

      if (data.type === PreviewMessageType.LEAVING) {
        setIsConnected(false);
        setIsLoading(true);
        return;
      }
      const { path, canGoBack, canGoForward } = data;
      setIsConnected(true);
      setPage({ path, canGoBack, canGoForward });
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [origin]);

  const send = (type: PreviewCommand, path?: string) =>
    frameRef.current?.contentWindow?.postMessage(
      { source: "store-dashboard", type, path },
      origin,
    );

  const openInNewFrame = (path: string) => {
    setFrame(({ id }) => ({ id: id + 1, src: new URL(path, origin).href }));
    setPage({ ...HOME_PAGE, path });
    setIsConnected(false);
    setIsLoading(true);
  };

  /** Accepts a path or a full address of the store; returns false for any other address. */
  const navigate = (address: string): boolean => {
    const target = URL.parse(address.trim(), origin);
    if (target?.origin !== origin) return false;

    const path = target.pathname + target.search + target.hash;
    if (isConnected) send(PreviewCommand.NAVIGATE, path);
    else openInNewFrame(path);
    return true;
  };

  const reload = () => {
    if (isConnected) send(PreviewCommand.RELOAD);
    else openInNewFrame(page.path);
  };

  return {
    frameProps: {
      ref: frameRef,
      src: frame.src,
      onLoad: () => setIsLoading(false),
    },
    /** Changes when the frame has to be created again. */
    frameId: frame.id,
    address: new URL(page.path, origin).href,
    canGoBack: isConnected && page.canGoBack,
    canGoForward: isConnected && page.canGoForward,
    isLoading,
    goBack: () => send(PreviewCommand.BACK),
    goForward: () => send(PreviewCommand.FORWARD),
    navigate,
    reload,
  };
};
