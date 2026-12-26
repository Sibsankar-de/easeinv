"use client";

import { Fragment, useEffect, useRef } from "react";
import { isSameDay } from "date-fns";
import { Button } from "@/components/ui/button";
import { Marker, MarkerContent } from "@/components/ui/marker";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Spinner } from "@/components/ui/spinner";
import { WebBuilderMessageDto } from "@/types/dto/webBuilderDto";
import { formatDay } from "../shared/format";
import { toRequests } from "../shared/requests";
import { RequestTurn } from "./RequestTurn";

export type OlderMessages = {
  hasMore: boolean;
  status: "idle" | "loading" | "failed";
  load: () => void;
};

/**
 * Loads the next older page when it scrolls into view. Stays outside the message
 * list: the scroller keeps its position only while the first child is a message.
 */
function OlderMessagesLoader({ status, load }: Omit<OlderMessages, "hasMore">) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || status !== "idle") return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && load(),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [status, load]);

  return (
    <div ref={ref} className="flex h-12 items-end justify-center">
      {status === "failed" ? (
        <Button variant="outline" size="sm" onClick={load}>
          Load earlier messages
        </Button>
      ) : (
        <Spinner className="text-muted-foreground" />
      )}
    </div>
  );
}

export function MessageThread({
  messages,
  olderMessages: { hasMore, status, load },
  onSend,
}: {
  messages: WebBuilderMessageDto[];
  olderMessages: OlderMessages;
  onSend: (prompt: string) => Promise<boolean>;
}) {
  const requests = toRequests(messages);
  const latest = requests.at(-1);

  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller>
        <MessageScrollerViewport className="[scrollbar-gutter:stable_both-edges] [scrollbar-width:thin]">
          {hasMore && <OlderMessagesLoader status={status} load={load} />}
          <MessageScrollerContent className="mx-auto max-w-3xl gap-10 px-4 py-6">
            {requests.map((request, index) => {
              const { createdAt, content } = request.prompt;
              const previous = requests[index - 1]?.prompt.createdAt;
              // The first loaded turn may continue a day that is not loaded yet.
              const isNewDay = previous
                ? !isSameDay(previous, createdAt)
                : !hasMore;
              return (
                <Fragment key={request.id}>
                  {isNewDay && (
                    <Marker className="-mb-4 justify-center text-xs">
                      <MarkerContent>
                        <time dateTime={createdAt}>{formatDay(createdAt)}</time>
                      </MarkerContent>
                    </Marker>
                  )}
                  <MessageScrollerItem messageId={request.id} scrollAnchor>
                    <RequestTurn
                      request={request}
                      onRetry={
                        request === latest ? () => onSend(content) : undefined
                      }
                    />
                  </MessageScrollerItem>
                </Fragment>
              );
            })}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton className="left-1/2" />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}
