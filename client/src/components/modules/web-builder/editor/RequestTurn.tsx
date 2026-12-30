"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/ui/markdown";
import { Message, MessageContent, MessageGroup } from "@/components/ui/message";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import {
  WebBuilderMessageDto,
  WebBuilderMessageStatus,
} from "@/types/dto/webBuilderDto";
import { formatDuration, formatTokens } from "../shared/format";
import type { StoreRequest } from "../shared/requests";
import { RunTimeline } from "./RunTimeline";
import { UserMessage } from "./UserMessage";

/** How long a finished run took and what it used, expandable to its steps. */
function RunDetails({ run }: { run: WebBuilderMessageDto }) {
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceTitle>
            Worked for {formatDuration(run.createdAt, run.updatedAt)}
          </TraceTitle>
          {run.totalTokens > 0 && (
            <TraceDescription>
              {formatTokens(run.totalTokens)} tokens
            </TraceDescription>
          )}
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <RunTimeline run={run} />
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

function FailedNotice({ onRetry }: { onRetry?: () => Promise<boolean> }) {
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = async () => {
    setIsRetrying(true);
    await onRetry?.();
    setIsRetrying(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Bubble variant="destructive">
        <BubbleContent>This request could not be completed.</BubbleContent>
      </Bubble>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleRetry}
          loading={isRetrying}
        >
          <RotateCcw />
          Try again
        </Button>
      )}
    </div>
  );
}

/** A request and the run that handles it. */
export function RequestTurn({
  request,
  onRetry,
}: {
  request: StoreRequest;
  /** Given only when the failed request can be sent again. */
  onRetry?: () => Promise<boolean>;
}) {
  const { run } = request;

  const renderResult = () => {
    if (run.status === WebBuilderMessageStatus.FAILED) {
      return <FailedNotice onRetry={onRetry} />;
    }
    return (
      <Bubble variant="ghost">
        <BubbleContent>
          <Markdown>{run.content || "Your store has been updated."}</Markdown>
        </BubbleContent>
      </Bubble>
    );
  };
  const isFinished =
    run.status === WebBuilderMessageStatus.COMPLETED ||
    run.status === WebBuilderMessageStatus.FAILED;

  return (
    <MessageGroup className="gap-5">
      <UserMessage request={request} />
      <Message>
        <MessageContent>
          {isFinished ? (
            <>
              <RunDetails run={run} />
              {renderResult()}
            </>
          ) : (
            <RunTimeline run={run} />
          )}
        </MessageContent>
      </Message>
    </MessageGroup>
  );
}
