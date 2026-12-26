import { differenceInCalendarDays, format } from "date-fns";

const tokenFormat = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatTokens = (tokens: number) => tokenFormat.format(tokens);

export const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Leaves out the units that are zero, e.g. "42s", "6m 12s", "1h 5m". */
export const formatDuration = (from: string, to: string) => {
  const seconds = Math.max(
    0,
    Math.round((Date.parse(to) - Date.parse(from)) / 1000),
  );
  const parts = [
    { value: Math.floor(seconds / 3600), unit: "h" },
    { value: Math.floor((seconds % 3600) / 60), unit: "m" },
    { value: seconds % 60, unit: "s" },
  ].filter(({ value }) => value > 0);
  return parts.map(({ value, unit }) => `${value}${unit}`).join(" ") || "0s";
};

/** Today, Yesterday, the weekday within the last week, then the full date. */
export const formatDay = (value: string) => {
  const daysAgo = differenceInCalendarDays(new Date(), value);
  if (daysAgo <= 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  return format(value, daysAgo < 7 ? "EEEE" : "d MMMM yyyy");
};
