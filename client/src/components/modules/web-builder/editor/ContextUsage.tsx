"use client";

import { InputGroupButton } from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatTokens } from "../shared/format";

const CONTEXT_LIMIT = 1_000_000;

function UsageRing({ percent }: { percent: number }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      className="size-4 -rotate-90 fill-none stroke-3"
    >
      <circle cx="10" cy="10" r="8" className="stroke-foreground/15" />
      <circle
        cx="10"
        cy="10"
        r="8"
        pathLength={100}
        strokeDasharray={`${percent} 100`}
        className="stroke-primary"
      />
    </svg>
  );
}

/** Context used by the session, with the exact figures on click. */
export function ContextUsage({ contextLength }: { contextLength: number }) {
  const percent = Math.min(
    100,
    Math.round((contextLength / CONTEXT_LIMIT) * 100),
  );
  const usedTokens = formatTokens(contextLength);
  const rows = [
    {
      label: "Context",
      value: `${usedTokens} of ${formatTokens(CONTEXT_LIMIT)}`,
    },
    { label: "Total tokens used", value: usedTokens },
  ];

  return (
    <Popover>
      <PopoverTrigger
        render={
          <InputGroupButton
            aria-label={`${percent}% of the context is used`}
            className="gap-1.5 px-2 font-normal tabular-nums"
          />
        }
      >
        <UsageRing percent={percent} />
        {percent}%
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-60 p-3">
        <dl className="space-y-2">
          {rows.map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
