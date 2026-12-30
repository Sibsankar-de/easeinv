import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { WebBuilderMessageStatus } from "@/types/dto/webBuilderDto";
import type { StoreRequest } from "../shared/requests";
import { StorefrontPreview } from "../shared/StorefrontPreview";
import { RunStatusBar } from "./RunStatusBar";

type SummaryCopy = { title: string; action: string };

const IN_PROGRESS_COPY: SummaryCopy = {
  title: "Your store is being updated",
  action: "Follow progress",
};

const SUMMARY_COPY: Record<WebBuilderMessageStatus, SummaryCopy> = {
  [WebBuilderMessageStatus.PENDING]: IN_PROGRESS_COPY,
  [WebBuilderMessageStatus.RUNNING]: IN_PROGRESS_COPY,
  [WebBuilderMessageStatus.WAITING_FOR_ANSWER]: {
    title: "We need a few details from you",
    action: "Answer questions",
  },
  [WebBuilderMessageStatus.COMPLETED]: {
    title: "Your store is up to date",
    action: "Continue building",
  },
  [WebBuilderMessageStatus.FAILED]: {
    title: "The last request could not be completed",
    action: "Open editor",
  },
};

/** State of the store, its last request and the way back into the editor. */
export function StoreSummary({
  request: { prompt, run },
  editorPath,
}: {
  request: StoreRequest;
  editorPath: string;
}) {
  const { title, action } = SUMMARY_COPY[run.status];
  const isRunning = SUMMARY_COPY[run.status] === IN_PROGRESS_COPY;

  return (
    <Card className="gap-0 py-0 md:flex-row">
      <div className="hidden w-1/2 shrink-0 items-start justify-center overflow-hidden border-r bg-muted/50 px-10 pt-10 md:flex md:h-80">
        <StorefrontPreview className="max-w-lg" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-6 p-6 lg:p-10">
        <div className="space-y-2">
          <CardTitle className="text-xl font-semibold tracking-tight">
            <h2>{title}</h2>
          </CardTitle>
          <CardDescription className="line-clamp-2 wrap-break-word">
            {prompt.content}
          </CardDescription>
          <CardDescription className="text-xs">
            Last request,{" "}
            {formatDistanceToNow(new Date(prompt.createdAt), {
              addSuffix: true,
            })}
          </CardDescription>
        </div>
        {isRunning && <RunStatusBar run={run} />}
        <Link
          href={editorPath}
          className={buttonVariants({ size: "md", className: "w-fit" })}
        >
          {action}
          <ArrowRight />
        </Link>
      </div>
    </Card>
  );
}
