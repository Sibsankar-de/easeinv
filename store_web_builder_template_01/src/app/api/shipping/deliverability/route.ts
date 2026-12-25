import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EaseinvApiError } from "@/lib/easeinv-api";
import { checkDeliverability } from "@/services/shipping-service";

const checkDeliverabilitySchema = z
  .object({
    productId: z.string().uuid(),
    pincode: z.string().trim().optional().default(""),
    city: z.string().trim().optional().default(""),
    state: z.string().trim().optional().default(""),
    country: z.string().trim().optional().default(""),
    addressLine: z.string().trim().optional().default(""),
  })
  .refine(
    (data) => Boolean(data.pincode || data.city || data.state || data.country),
    {
      message:
        "At least one of pincode, city, state, or country is required.",
    }
  );

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = checkDeliverabilitySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Invalid deliverability check request.",
          errors: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await checkDeliverability(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof EaseinvApiError) {
      return NextResponse.json(
        { message: error.message, errors: error.errors },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { message: "Failed to check product deliverability." },
      { status: 500 }
    );
  }
}
