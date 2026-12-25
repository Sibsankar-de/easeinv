import type {
  EaseinvApiErrorResponse,
  EaseinvApiResponse,
} from "@/types";

export const CUSTOMER_SESSION_COOKIE = "easeinv_customer_session";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class EaseinvApiError extends Error {
  public readonly statusCode: number;
  public readonly errors: unknown[];

  constructor(statusCode: number, message: string, errors: unknown[] = []) {
    super(message);
    this.name = "EaseinvApiError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-");
}

function assertServerSide(): void {
  if (typeof window !== "undefined") {
    throw new Error(
      "easeinv-api must only be imported and executed on the server."
    );
  }
}

export function hasEaseinvConfig(): boolean {
  return Boolean(
    process.env.EASEINV_API_URL?.trim() && process.env.STORE_API_KEY?.trim()
  );
}

export function getEaseinvConfig(): { baseUrl: string; apiKey: string } {
  assertServerSide();
  const rawBaseUrl = process.env.EASEINV_API_URL?.trim();
  const apiKey = process.env.STORE_API_KEY?.trim();

  if (!rawBaseUrl) {
    throw new EaseinvApiError(
      500,
      "Missing required environment variable: EASEINV_API_URL"
    );
  }

  if (!apiKey) {
    throw new EaseinvApiError(
      500,
      "Missing required environment variable: STORE_API_KEY"
    );
  }

  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  return { baseUrl, apiKey };
}

export interface EaseinvFetchOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined | null>;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: EaseinvFetchOptions["query"]
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

export async function easeinvRawFetch(
  path: string,
  options: EaseinvFetchOptions = {}
): Promise<Response> {
  const { baseUrl, apiKey } = getEaseinvConfig();
  const { query, headers = {}, ...rest } = options;
  const url = buildUrl(baseUrl, path, query);

  return fetch(url, {
    ...rest,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
  });
}

export async function easeinvFetch<T>(
  path: string,
  options: EaseinvFetchOptions = {}
): Promise<T> {
  const response = await easeinvRawFetch(path, options);
  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    const errPayload = payload as Partial<EaseinvApiErrorResponse> | null;
    throw new EaseinvApiError(
      errPayload?.statusCode ?? response.status,
      errPayload?.message ??
        `Easeinv API request failed with status ${response.status}`,
      Array.isArray(errPayload?.errors) ? errPayload.errors : []
    );
  }

  const envelope = payload as Partial<EaseinvApiResponse<T>> | null;
  if (!envelope || envelope.success !== true) {
    throw new EaseinvApiError(
      response.status,
      envelope?.messege ?? "Unexpected response format from Easeinv API"
    );
  }

  return envelope.data as T;
}
