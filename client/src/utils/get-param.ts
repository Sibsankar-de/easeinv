export type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Safely extracts a single string query parameter value from Next.js `searchParams`.
 */
export function getParam(
  params: SearchParams,
  key: string,
): string | undefined {
  const value = params[key];
  return typeof value === "string" ? value : undefined;
}
