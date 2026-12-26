"use client";

import { InputGroupButton } from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SAMPLE_USAGE } from "@/constants/webBuilderUsage";
import { formatTokens } from "../shared/format";

const { contextLimit, contextTokens, sessionTokens } = SAMPLE_USAGE;

const USED_PERCENT = Math.round((contextTokens / contextLimit) * 100);

const ROWS = [
  {
    label: "Context",
    value: `${formatTokens(contextTokens)} of ${formatTokens(contextLimit)}`,
  },
  { label: "Tokens this session", value: formatTokens(sessionTokens) },
];

function UsageRing() {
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
        strokeDasharray={`${USED_PERCENT} 100`}
        className="stroke-primary"
      />
    </svg>
  );
}

/** Context used by the session, with the exact figures on click. */
export function ContextUsage() {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <InputGroupButton
            aria-label={`${USED_PERCENT}% of the context is used`}
            className="gap-1.5 px-2 font-normal tabular-nums"
          />
        }
      >
        <UsageRing />
        {USED_PERCENT}%
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-60 p-3">
        <dl className="space-y-2">
          {ROWS.map(({ label, value }) => (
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
