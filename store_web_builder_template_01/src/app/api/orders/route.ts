import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EaseinvApiError } from "@/lib/easeinv-api";
import { getAuthenticatedCustomer } from "@/services/customer-service";
import { createOrder, searchOrders } from "@/services/order-service";
import type { EaseinvOrderStatus } from "@/types";

const createOrderSchema = z.object({
  shippingAddress: z.object({
    addressLine: z.string().trim().min(1, "Address line is required"),
    city: z.string().trim().optional().default(""),
    state: z.string().trim().optional().default(""),
    pincode: z.string().trim().optional().default(""),
    country: z.string().trim().min(1, "Country is required"),
  }),
  billItems: z
    .array(
      z.object({
        productId: z.string().uuid(),
        netQuantity: z.number().positive(),
        stockUnit: z.string().trim().min(1).optional(),
        variantId: z.string().uuid().optional(),
      })
    )
    .min(1, "At least one item is required"),
  couponCode: z.string().trim().optional().nullable(),
  note: z.string().trim().optional(),
});

const allowedStatuses = new Set<EaseinvOrderStatus>([
  "PENDING",
  "PROCESSING",
  "DISPATCHED",
  "COMPLETED",
  "REJECTED",
]);

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedCustomer();
  if (!session) {
    return NextResponse.json(
      { message: "Customer authentication is required." },
      { status: 401 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const rawStatus = sp.get("status") as EaseinvOrderStatus | null;
  const status =
    rawStatus && allowedStatuses.has(rawStatus) ? rawStatus : undefined;
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit") ?? 10) || 10));

  try {
    const result = await searchOrders({
      customerId: session.customer.id,
      page,
      limit,
      status,
      query: sp.get("query") ?? undefined,
      sortBy: sp.get("sortBy") ?? "createdAt",
      sortOrder: sp.get("sortOrder") === "asc" ? "asc" : "desc",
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
      { message: "Failed to fetch orders." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getAuthenticatedCustomer();
  if (!session) {
    return NextResponse.json(
      { message: "Please sign in before placing an order." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Invalid order request.",
          errors: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    // Never trust client-supplied prices or customerId; omit pricePerQuantity so the server computes authoritative pricing,
    // and explicitly set paidAmount: 0 because payment collection APIs are deferred.
    const order = await createOrder({
      customerId: session.customer.id,
      shippingAddress: parsed.data.shippingAddress,
      invoiceData: {
        billItems: parsed.data.billItems.map((item) => ({
          productId: item.productId,
          netQuantity: item.netQuantity,
          stockUnit: item.stockUnit,
          variantId: item.variantId,
        })),
        paidAmount: 0,
        discountPercent: 0,
        note: parsed.data.note,
      },
      couponCode: parsed.data.couponCode || null,
      note: parsed.data.note,
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    if (error instanceof EaseinvApiError) {
      return NextResponse.json(
        { message: error.message, errors: error.errors },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { message: "Failed to create order." },
      { status: 500 }
    );
  }
}
