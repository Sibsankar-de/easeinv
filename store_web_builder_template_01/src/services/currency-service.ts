import { cache } from "react";

export interface ExchangeRatesResponseDTO {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
}

interface OpenExchangeRateApiResponse {
  result?: string;
  base_code?: string;
  time_last_update_utc?: string;
  rates?: Record<string, number>;
}

const CURRENCY_CODE_REGEX = /^[A-Z]{3}$/;

export const getExchangeRates = cache(
  async (baseCurrency = "USD"): Promise<ExchangeRatesResponseDTO> => {
    const base = baseCurrency.trim().toUpperCase();
    const safeBase = CURRENCY_CODE_REGEX.test(base) ? base : "USD";

    const fallback: ExchangeRatesResponseDTO = {
      base: safeBase,
      rates: { [safeBase]: 1 },
      updatedAt: new Date().toISOString(),
    };

    try {
      const response = await fetch(
        `https://open.er-api.com/v6/latest/${encodeURIComponent(safeBase)}`,
        {
          next: { revalidate: 3600, tags: [`exchange-rates-${safeBase}`] },
          signal: AbortSignal.timeout(5000),
        }
      );

      if (!response.ok) {
        return fallback;
      }

      const payload = (await response.json()) as OpenExchangeRateApiResponse;
      if (payload.result !== "success" || !payload.rates) {
        return fallback;
      }

      return {
        base: safeBase,
        rates: payload.rates,
        updatedAt: payload.time_last_update_utc ?? new Date().toISOString(),
      };
    } catch {
      return fallback;
    }
  }
);
