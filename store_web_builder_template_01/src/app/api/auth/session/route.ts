import { NextRequest, NextResponse } from "next/server";
import { CUSTOMER_SESSION_COOKIE, EaseinvApiError } from "@/lib/easeinv-api";
import { verifyCustomerSession } from "@/services/customer-service";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;

  if (!token) {
    return NextResponse.json(
      { authenticated: false, customer: null, expiresAt: null },
      { status: 200 }
    );
  }

  try {
    const session = await verifyCustomerSession(token);
    return NextResponse.json({
      authenticated: true,
      customer: session.customer,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    const response = NextResponse.json(
      {
        authenticated: false,
        customer: null,
        expiresAt: null,
      },
      { status: 200 }
    );

    if (
      error instanceof EaseinvApiError &&
      (error.statusCode === 401 || error.statusCode === 403 || error.statusCode === 404)
    ) {
      response.cookies.delete(CUSTOMER_SESSION_COOKIE);
    }

    return response;
  }
}
