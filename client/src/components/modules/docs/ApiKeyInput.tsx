"use client";

import { KeyRound, RotateCcw, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ApiKeyInputProps {
  apiKey: string;
  onKeyChange: (key: string) => void;
  onReset: () => void;
}

/** API key bar for the explorer. The key is kept in this browser only. */
export function ApiKeyInput({ apiKey, onKeyChange, onReset }: ApiKeyInputProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 md:flex-row md:items-center">
      <div className="flex shrink-0 items-center gap-3 md:w-64">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <KeyRound className="size-4" />
        </span>
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold">
            API key
            <Badge variant="success" className="h-4.5 px-1.5 text-[10px]">
              Sandbox
            </Badge>
          </p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <ShieldCheck className="size-3" />
            Stored in this browser only
          </p>
        </div>
      </div>
      <div className="flex flex-1 items-center gap-2">
        <Input
          type="password"
          value={apiKey}
          onValueChange={onKeyChange}
          placeholder="sk_live_…"
          aria-label="API key"
          inputClass="font-mono text-xs"
        />
        <Button variant="outline" onClick={onReset} tooltip="Use the sandbox test key">
          <RotateCcw />
          Reset
        </Button>
      </div>
    </div>
  );
}
