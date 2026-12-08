"use client";

import React, { useState } from "react";
import { Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

interface CopyButtonProps {
  text: string;
}

export function CopyButton({ text }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy code: ", err);
    }
  };

  return (
    <Button
      variant="none"
      onClick={handleCopy}
      className={cn(
        "p-1.5 border border-code-border bg-code/80 rounded-md",
        "hover:bg-code-border text-code-muted hover:text-code-foreground",
      )}
      tooltip={copied ? "Copied!" : "Copy code"}
      aria-label="Copy code snippet"
    >
      {copied ? (
        <Check className="w-4 h-4 text-chart-2" />
      ) : (
        <Copy className="w-4 h-4" />
      )}
    </Button>
  );
}
