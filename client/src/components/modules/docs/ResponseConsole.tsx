"use client";

import { Clock, Inbox, Reply } from "lucide-react";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { HighlightedLines } from "./CodeHighlight";

export interface ProxyResponse {
  status: number;
  statusText: string;
  data: unknown;
  elapsed: number;
  redirectUrl?: string | null;
}

interface ResponseConsoleProps {
  loading: boolean;
  response: ProxyResponse | null;
}

function statusVariant(status: number) {
  if (status >= 200 && status < 300) return "success" as const;
  if (status >= 300 && status < 400) return "info" as const;
  if (status >= 400 && status < 500) return "warning" as const;
  return "danger" as const;
}

/** API explorer response panel — shadcn Code Block with status and timing. */
export function ResponseConsole({ loading, response }: ResponseConsoleProps) {
  const responseStr = response ? JSON.stringify(response.data, null, 2) : null;
  const isError = !!response && response.status >= 400;

  return (
    <CodeBlock
      size="sm"
      variant={isError ? "destructive" : "default"}
      className="dark bg-card dark:bg-card"
    >
      <CodeBlockHeader className="border-b pb-2.5">
        <CodeBlockTitle>
          <Reply />
          Response
        </CodeBlockTitle>
        {response && (
          <CodeBlockActions>
            <Badge variant={statusVariant(response.status)} className="font-mono">
              {response.status} {response.statusText}
            </Badge>
            <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground">
              <Clock className="size-3" />
              {response.elapsed} ms
            </span>
            {responseStr && <CodeBlockCopyButton value={responseStr} />}
          </CodeBlockActions>
        )}
      </CodeBlockHeader>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Spinner />
          Sending request…
        </div>
      ) : responseStr ? (
        <CodeBlockContent style={{ maxHeight: "28rem" }}>
          <HighlightedLines code={responseStr} language="json" />
        </CodeBlockContent>
      ) : (
        <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-center">
          <Inbox className="size-5 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Press <span className="font-medium text-foreground">Send</span> (Ctrl + Enter) to
            make a request.
          </p>
        </div>
      )}
    </CodeBlock>
  );
}
