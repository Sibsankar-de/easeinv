/** Date helpers shared by DateInput / DateRangePicker. Dates are `YYYY-MM-DD` strings. */

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Parses `YYYY-MM-DD` as a local date; also accepts full ISO timestamps. */
export function parseDateStr(str?: string | null): Date | undefined {
  if (!str) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const iso = new Date(str);
  return isNaN(iso.getTime()) ? undefined : iso;
}

export function formatDateDisplay(str?: string | null): string {
  const d = parseDateStr(str);
  if (!d) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
