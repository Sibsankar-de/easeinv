import { cookies } from "next/headers";
import {
  CUSTOMER_SESSION_COOKIE,
  EaseinvApiError,
  easeinvFetch,
  easeinvRawFetch,
} from "@/lib/easeinv-api";
import type { EaseinvCustomerSessionDTO } from "@/types";

export async function getCustomerAuthRedirectUrl(
  redirectUrl: string
): Promise<string> {
  const response = await easeinvRawFetch("/api/v1/customers/authenticate", {
    method: "GET",
    query: { redirect_url: redirectUrl },
    redirect: "manual",
    cache: "no-store",
  });

  const location = response.headers.get("location");
  if (response.status >= 300 && response.status < 400 && location) {
    return location;
  }

  let message = "Failed to initiate customer authentication.";
  try {
    const payload = (await response.json()) as { message?: string };
    if (payload?.message) {
      message = payload.message;
    }
  } catch {
    // Non-JSON error body
  }

  throw new EaseinvApiError(response.status, message);
}

export async function verifyCustomerSession(
  sessionToken: string
): Promise<EaseinvCustomerSessionDTO> {
  return easeinvFetch<EaseinvCustomerSessionDTO>(
    "/api/v1/customers/authenticate/session",
    {
      method: "GET",
      headers: { "x-customer-token": sessionToken },
      cache: "no-store",
    }
  );
}

export async function logoutCustomerSession(
  sessionToken: string
): Promise<void> {
  await easeinvFetch<null>("/api/v1/customers/authenticate/logout", {
    method: "POST",
    headers: { "x-customer-token": sessionToken },
    cache: "no-store",
  });
}

export async function getSessionTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value ?? null;
}

export async function getAuthenticatedCustomer(): Promise<EaseinvCustomerSessionDTO | null> {
  const token = await getSessionTokenFromCookies();
  if (!token) {
    return null;
  }

  try {
    return await verifyCustomerSession(token);
  } catch {
    return null;
  }
}
