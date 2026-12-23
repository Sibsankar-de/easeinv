import { NextRequest, NextResponse } from "next/server";
import { CUSTOMER_SESSION_COOKIE } from "@/lib/easeinv-api";
import { logoutCustomerSession } from "@/services/customer-service";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;

  if (token) {
    try {
      await logoutCustomerSession(token);
    } catch {
      // Clear local cookie even if remote revocation fails
    }
  }

  const response = NextResponse.json({ success: true });
  response.cookies.delete(CUSTOMER_SESSION_COOKIE);
  return response;
}
