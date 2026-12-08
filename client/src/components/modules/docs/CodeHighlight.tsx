"use client";

import type { ReactNode } from "react";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@/components/ui/code-block";
import { useHighlightedCode } from "@/hooks/use-highlighted-code";
import { cn } from "@/utils/cn";

/** Shiki-highlighted lines for a shadcn `CodeBlockContent`. */
export function HighlightedLines({
  code,
  language,
}: {
  code: string;
  language: string;
}) {
  const lines = useHighlightedCode(code, language);
  return (
    <>
      {lines.map((line, i) => (
        <CodeBlockLine key={i}>{line}</CodeBlockLine>
      ))}
    </>
  );
}

interface CodeHighlightProps {
  code: string;
  language: string;
  /** Optional header title (e.g. "Example body"). */
  title?: ReactNode;
  /** Value for the copy button; defaults to `code`. Pass `false` to hide it. */
  copyValue?: string | false;
  className?: string;
  /** Max height of the scrollable content. */
  maxHeight?: string;
}

/**
 * Syntax-highlighted code built on the shadcn/ui Code Block (design.md §4.5).
 */
export function CodeHighlight({
  code,
  language,
  title,
  copyValue,
  className,
  maxHeight,
}: CodeHighlightProps) {
  const copy = copyValue === undefined ? code : copyValue;
  return (
    <CodeBlock size="sm" className={cn("bg-card", className)}>
      {title ? (
        <CodeBlockHeader>
          <CodeBlockTitle>{title}</CodeBlockTitle>
          {copy !== false && (
            <CodeBlockActions>
              <CodeBlockCopyButton value={copy} />
            </CodeBlockActions>
          )}
        </CodeBlockHeader>
      ) : (
        copy !== false && (
          <CodeBlockActions>
            <CodeBlockCopyButton value={copy} />
          </CodeBlockActions>
        )
      )}
      <CodeBlockContent style={maxHeight ? { maxHeight } : undefined}>
        <HighlightedLines code={code} language={language} />
      </CodeBlockContent>
    </CodeBlock>
  );
}
