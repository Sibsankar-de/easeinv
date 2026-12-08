import { cn } from "@/utils/cn";
import type { HttpMethod } from "@/lib/api-explorer/endpoints";

const methodStyles: Record<HttpMethod, string> = {
  GET: "bg-success/10 text-success",
  POST: "bg-info/10 text-info",
  PATCH: "bg-warning/10 text-warning",
  DELETE: "bg-destructive/10 text-destructive",
};

/** Fixed-width HTTP method label used across the API explorer. */
export function MethodBadge({
  method,
  className,
}: {
  method: HttpMethod;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-14 shrink-0 items-center justify-center rounded-md py-0.5 font-mono text-[10px] font-bold tracking-wide",
        methodStyles[method],
        className,
      )}
    >
      {method}
    </span>
  );
}
