import currencyCodes from "currency-codes";
import getSymbolFromCurrency from "currency-symbol-map";
import { getCode, getData } from "country-list";

export interface CountryCurrencyDTO {
  code: string;
  name: string;
  currency: string;
  currencyName: string;
  symbol: string | null;
  digits: number;
  locale: string;
  flag: string;
}

const normalizeCountryName = (value: string): string =>
  value
    .toLowerCase()
    .replace(/\(the\)/g, "")
    .replace(/\bof america\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function countryCodeToFlag(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "";
  return String.fromCodePoint(
    ...upper.split("").map((char) => 127397 + char.charCodeAt(0))
  );
}

const buildCountryCurrencyList = (): CountryCurrencyDTO[] => {
  const allCountries = getData();
  const countryByCode = new Map(allCountries.map((c) => [c.code, c]));
  const countryByNormName = new Map(
    allCountries.map((c) => [normalizeCountryName(c.name), c])
  );
  const mapped = new Map<string, CountryCurrencyDTO>();

  for (const cur of currencyCodes.data) {
    if (!cur.code || !cur.currency || !cur.countries?.length) continue;
    // Skip ISO 4217 non-tender / commodity / testing codes (X*).
    if (cur.code.startsWith("X")) continue;

    const symbol = getSymbolFromCurrency(cur.code) || null;
    const digits = typeof cur.digits === "number" ? cur.digits : 2;

    for (const rawCountry of cur.countries) {
      const cleaned = rawCountry.replace(/\s*\(the\)\s*/gi, "").trim();
      const isoCode =
        getCode(cleaned) ||
        getCode(rawCountry) ||
        countryByNormName.get(normalizeCountryName(rawCountry))?.code;

      if (!isoCode || mapped.has(isoCode)) continue;
      const country = countryByCode.get(isoCode);
      if (!country) continue;

      mapped.set(isoCode, {
        code: country.code,
        name: country.name,
        currency: cur.code,
        currencyName: cur.currency,
        symbol,
        digits,
        locale: `en-${country.code}`,
        flag: countryCodeToFlag(country.code),
      });
    }
  }

  return Array.from(mapped.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
};

export const COUNTRY_CURRENCY_LIST: CountryCurrencyDTO[] =
  buildCountryCurrencyList();

const COUNTRY_BY_CODE = new Map(
  COUNTRY_CURRENCY_LIST.map((entry) => [entry.code, entry])
);

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Europe/London": "GB",
  "Europe/Berlin": "DE",
  "Europe/Paris": "FR",
  "Europe/Rome": "IT",
  "Europe/Madrid": "ES",
  "Europe/Amsterdam": "NL",
  "Europe/Dublin": "IE",
  "Europe/Zurich": "CH",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Asia/Singapore": "SG",
  "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA",
  "Asia/Tokyo": "JP",
  "Asia/Shanghai": "CN",
  "Asia/Seoul": "KR",
  "Asia/Hong_Kong": "HK",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Jakarta": "ID",
  "Asia/Manila": "PH",
  "Asia/Bangkok": "TH",
  "Asia/Dhaka": "BD",
  "Asia/Karachi": "PK",
  "Asia/Colombo": "LK",
  "Asia/Kathmandu": "NP",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Pacific/Auckland": "NZ",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Sao_Paulo": "BR",
  "America/Mexico_City": "MX",
  "Africa/Johannesburg": "ZA",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
};

export function getCountryByCode(
  code?: string | null
): CountryCurrencyDTO | null {
  if (!code) return null;
  return COUNTRY_BY_CODE.get(code.trim().toUpperCase()) ?? null;
}

export function getDefaultCountryForCurrency(
  currency: string
): CountryCurrencyDTO {
  const normalized = currency.trim().toUpperCase();
  const prefix = normalized.slice(0, 2);

  return (
    COUNTRY_BY_CODE.get(prefix) ??
    COUNTRY_CURRENCY_LIST.find((entry) => entry.currency === normalized) ??
    COUNTRY_BY_CODE.get("US") ??
    COUNTRY_CURRENCY_LIST[0]
  );
}

function extractRegionFromLocaleTag(tag?: string | null): string | null {
  if (!tag) return null;
  const cleaned = tag.split(";")[0]?.trim();
  if (!cleaned) return null;
  const parts = cleaned.split(/[-_]/);
  if (parts.length < 2) return null;
  const region = parts[parts.length - 1]?.toUpperCase();
  return region && COUNTRY_BY_CODE.has(region) ? region : null;
}

export function detectCountryFromBrowser(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timeZone && TIMEZONE_TO_COUNTRY[timeZone]) {
      const mapped = TIMEZONE_TO_COUNTRY[timeZone];
      if (COUNTRY_BY_CODE.has(mapped)) return mapped;
    }
  } catch {
    // Ignore Intl errors in restricted environments.
  }

  const languages = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];

  for (const lang of languages) {
    const region = extractRegionFromLocaleTag(lang);
    if (region) return region;
  }

  return null;
}

export function convertCurrencyAmount(
  amount: number,
  rates: Record<string, number>,
  baseCurrency: string,
  targetCurrency: string
): number {
  const base = baseCurrency.trim().toUpperCase();
  const target = targetCurrency.trim().toUpperCase();
  if (base === target) return amount;

  const rate = rates[target];
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    return amount;
  }
  return amount * rate;
}

export function formatCurrencyAmount(
  amount: number,
  currency: string,
  locale = "en-US"
): string {
  const code = currency.trim().toUpperCase();
  const meta = currencyCodes.code(code);
  const digits = typeof meta?.digits === "number" ? meta.digits : 2;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    const symbol = getSymbolFromCurrency(code) || code;
    return `${symbol} ${amount.toFixed(digits)}`;
  }
}
