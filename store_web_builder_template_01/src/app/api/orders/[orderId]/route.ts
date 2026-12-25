import { NextRequest, NextResponse } from "next/server";
import { EaseinvApiError, isUuid } from "@/lib/easeinv-api";
import { getAuthenticatedCustomer } from "@/services/customer-service";
import { getOrderById } from "@/services/order-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const session = await getAuthenticatedCustomer();
  if (!session) {
    return NextResponse.json(
      { message: "Customer authentication is required." },
      { status: 401 }
    );
  }

  const { orderId } = await context.params;
  if (!isUuid(orderId)) {
    return NextResponse.json({ message: "Invalid order ID." }, { status: 400 });
  }

  try {
    const order = await getOrderById(orderId);
    if (order.customerId !== session.customer.id) {
      return NextResponse.json({ message: "Order not found." }, { status: 404 });
    }
    return NextResponse.json(order);
  } catch (error) {
    if (error instanceof EaseinvApiError) {
      return NextResponse.json(
        { message: error.message, errors: error.errors },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { message: "Failed to fetch order." },
      { status: 500 }
    );
  }
}
