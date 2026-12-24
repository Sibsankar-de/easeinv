import { NextRequest, NextResponse } from "next/server";
import { getExchangeRates } from "@/services/currency-service";
import { getStoreConfig } from "@/services/store-service";

export async function GET(request: NextRequest) {
  const requestedBase = request.nextUrl.searchParams.get("base")?.trim();
  const store = await getStoreConfig();
  const baseCurrency = requestedBase || store.currency || "USD";

  const exchange = await getExchangeRates(baseCurrency);
  return NextResponse.json(exchange);
}
