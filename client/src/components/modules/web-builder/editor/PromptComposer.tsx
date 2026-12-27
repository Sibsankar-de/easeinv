"use client";

import { useState } from "react";
import { ArrowUp } from "lucide-react";
import { InputGroupButton } from "@/components/ui/input-group";
import { MessageBox } from "../shared/MessageBox";
import { ContextUsage } from "./ContextUsage";

const MAX_PROMPT_LENGTH = 5000;

export function PromptComposer({
  onSend,
  isBusy,
  contextLength,
}: {
  onSend: (prompt: string) => Promise<boolean>;
  /** A request is in progress: the next one can be written but not sent. */
  isBusy: boolean;
  contextLength: number;
}) {
  const [prompt, setPrompt] = useState("");
  const [isSending, setIsSending] = useState(false);
  const canSend = !!prompt.trim() && !isBusy && !isSending;

  const handleSend = async () => {
    if (!canSend) return;
    setIsSending(true);
    if (await onSend(prompt.trim())) setPrompt("");
    setIsSending(false);
  };

  return (
    <MessageBox
      value={prompt}
      onChange={setPrompt}
      onSubmit={handleSend}
      label="Your request"
      placeholder={
        isBusy
          ? "Write your next request and send it when this one is done"
          : "Describe the change you need"
      }
      maxLength={MAX_PROMPT_LENGTH}
      footer={
        <>
          <ContextUsage contextLength={contextLength} />
          <InputGroupButton
            variant="default"
            size="icon-sm"
            aria-label="Send"
            onClick={handleSend}
            loading={isSending}
            // InputGroup dims as a whole around a natively disabled control.
            aria-disabled={!canSend}
            className="ml-auto rounded-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            <ArrowUp />
          </InputGroupButton>
        </>
      }
    />
  );
}
