import { easeinvFetch } from "@/lib/easeinv-api";
import type {
  EaseinvCalculateShippingRequestDTO,
  EaseinvCalculateShippingResponseDTO,
  EaseinvDeliverabilityRequestDTO,
  EaseinvDeliverabilityResponseDTO,
} from "@/types";

export async function calculateShipping(
  payload: EaseinvCalculateShippingRequestDTO
): Promise<EaseinvCalculateShippingResponseDTO> {
  return easeinvFetch<EaseinvCalculateShippingResponseDTO>(
    "/api/v1/orders/calculate-shipping",
    {
      method: "POST",
      body: JSON.stringify(payload),
      cache: "no-store",
    }
  );
}

export async function checkDeliverability(
  payload: EaseinvDeliverabilityRequestDTO
): Promise<EaseinvDeliverabilityResponseDTO> {
  return easeinvFetch<EaseinvDeliverabilityResponseDTO>(
    "/api/v1/orders/check-deliverability",
    {
      method: "POST",
      body: JSON.stringify(payload),
      cache: "no-store",
    }
  );
}
