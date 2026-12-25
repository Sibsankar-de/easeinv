import { NextRequest, NextResponse } from "next/server";
import { EaseinvApiError } from "@/lib/easeinv-api";
import { getCustomerAuthRedirectUrl } from "@/services/customer-service";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const nextPath = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
  const callbackUrl = new URL("/api/auth/callback", request.url);
  callbackUrl.searchParams.set("next", nextPath);

  try {
    const authUrl = await getCustomerAuthRedirectUrl(callbackUrl.toString());
    return NextResponse.redirect(authUrl);
  } catch (error) {
    const message =
      error instanceof EaseinvApiError
        ? error.message
        : "Unable to start customer sign-in.";
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("error", message);
    signInUrl.searchParams.set("next", nextPath);
    return NextResponse.redirect(signInUrl);
  }
}
