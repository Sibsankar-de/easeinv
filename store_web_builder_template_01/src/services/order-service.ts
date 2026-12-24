import { easeinvFetch } from "@/lib/easeinv-api";
import type {
  EaseinvCreateOrderRequestDTO,
  EaseinvOrderResponseDTO,
  EaseinvOrderStatus,
  EaseinvOrderSummaryDTO,
  EaseinvPaginatedResult,
  EaseinvVerifyCouponRequestDTO,
  EaseinvVerifyCouponResponseDTO,
} from "@/types";

export async function verifyCoupon(
  payload: EaseinvVerifyCouponRequestDTO
): Promise<EaseinvVerifyCouponResponseDTO> {
  return easeinvFetch<EaseinvVerifyCouponResponseDTO>(
    "/api/v1/orders/verify-coupon",
    {
      method: "POST",
      body: JSON.stringify(payload),
      cache: "no-store",
    }
  );
}

export async function createOrder(
  payload: EaseinvCreateOrderRequestDTO
): Promise<EaseinvOrderResponseDTO> {
  return easeinvFetch<EaseinvOrderResponseDTO>("/api/v1/orders", {
    method: "POST",
    body: JSON.stringify(payload),
    cache: "no-store",
  });
}

export async function searchOrders(query?: {
  page?: number;
  limit?: number;
  status?: EaseinvOrderStatus;
  customerId?: string;
  query?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}): Promise<EaseinvPaginatedResult<EaseinvOrderSummaryDTO>> {
  return easeinvFetch<EaseinvPaginatedResult<EaseinvOrderSummaryDTO>>(
    "/api/v1/orders",
    {
      method: "GET",
      query,
      cache: "no-store",
    }
  );
}

export async function getOrderById(
  orderId: string
): Promise<EaseinvOrderResponseDTO> {
  return easeinvFetch<EaseinvOrderResponseDTO>(
    `/api/v1/orders/${encodeURIComponent(orderId)}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );
}
