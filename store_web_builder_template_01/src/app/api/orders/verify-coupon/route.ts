import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EaseinvApiError } from "@/lib/easeinv-api";
import { getAuthenticatedCustomer } from "@/services/customer-service";
import { verifyCoupon } from "@/services/order-service";

const verifyCouponSchema = z.object({
  couponCode: z.string().trim().min(1, "Coupon code is required"),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        netQuantity: z.number().positive(),
        stockUnit: z.string().trim().min(1).optional(),
        variantId: z.string().uuid().optional(),
      })
    )
    .min(1, "At least one item is required"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = verifyCouponSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Invalid coupon verification request.",
          errors: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const session = await getAuthenticatedCustomer();

    const result = await verifyCoupon({
      couponCode: parsed.data.couponCode,
      customerId: session?.customer.id,
      items: parsed.data.items,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof EaseinvApiError) {
      return NextResponse.json(
        { message: error.message, errors: error.errors },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { message: "Failed to verify coupon." },
      { status: 500 }
    );
  }
}
