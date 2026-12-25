import { NextRequest, NextResponse } from "next/server";
import { CUSTOMER_SESSION_COOKIE, EaseinvApiError } from "@/lib/easeinv-api";
import { verifyCustomerSession } from "@/services/customer-service";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim();
  const nextPath = sanitizeNextPath(request.nextUrl.searchParams.get("next"));

  if (!token) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("error", "Missing authentication token.");
    return NextResponse.redirect(signInUrl);
  }

  try {
    const session = await verifyCustomerSession(token);
    const expiresAt = new Date(session.expiresAt);
    const response = NextResponse.redirect(new URL(nextPath, request.url));

    response.cookies.set({
      name: CUSTOMER_SESSION_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      ...(Number.isNaN(expiresAt.getTime()) ? {} : { expires: expiresAt }),
    });

    return response;
  } catch (error) {
    const message =
      error instanceof EaseinvApiError
        ? error.message
        : "Authentication session verification failed.";
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("error", message);
    return NextResponse.redirect(signInUrl);
  }
}
