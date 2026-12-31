import { NextResponse } from "next/server";
import { z } from "zod";
import { getProductBySlug } from "@/services";

const slugSchema = z.string().trim().min(1).max(255);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const slug = slugSchema.safeParse((await params).slug);
  if (!slug.success) {
    return NextResponse.json({ message: "Invalid product." }, { status: 400 });
  }

  const product = await getProductBySlug(slug.data);
  if (!product) {
    return NextResponse.json({ message: "Product not found." }, { status: 404 });
  }
  return NextResponse.json(product);
}
