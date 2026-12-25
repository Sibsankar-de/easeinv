import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EaseinvApiError } from "@/lib/easeinv-api";
import { calculateShipping } from "@/services/shipping-service";

const calculateShippingSchema = z.object({
  shippingAddress: z.object({
    addressLine: z.string().trim().min(1, "Address line is required"),
    city: z.string().trim().optional().default(""),
    state: z.string().trim().optional().default(""),
    pincode: z.string().trim().optional().default(""),
    country: z.string().trim().min(1, "Country is required"),
  }),
  subtotal: z.number().nonnegative(),
  productId: z.string().uuid().optional(),
  productIds: z.array(z.string().uuid()).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = calculateShippingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Invalid shipping calculation request.",
          errors: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await calculateShipping(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof EaseinvApiError) {
      return NextResponse.json(
        { message: error.message, errors: error.errors },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { message: "Failed to calculate shipping charge." },
      { status: 500 }
    );
  }
}
