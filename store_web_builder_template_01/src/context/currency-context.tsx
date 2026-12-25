"use client";

import * as React from "react";
import {
  COUNTRY_CURRENCY_LIST,
  convertCurrencyAmount,
  detectCountryFromBrowser,
  formatCurrencyAmount,
  getCountryByCode,
  getDefaultCountryForCurrency,
  type CountryCurrencyDTO,
} from "@/lib/currency";

const COUNTRY_STORAGE_KEY = "easeinv_store_country";

interface CurrencyApiPayload {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
}

interface CurrencyContextValue {
  country: CountryCurrencyDTO;
  countries: CountryCurrencyDTO[];
  storeCurrency: string;
  exchangeRate: number;
  isConverted: boolean;
  isLoadingRates: boolean;
  setCountryCode: (code: string) => void;
  convert: (amountInStoreCurrency: number) => number;
  format: (amountInStoreCurrency: number) => string;
  formatStoreAmount: (amountInStoreCurrency: number) => string;
}

const CurrencyContext = React.createContext<CurrencyContextValue | undefined>(
  undefined
);

export function CurrencyProvider({
  storeCurrency = "USD",
  children,
}: {
  storeCurrency?: string;
  children: React.ReactNode;
}) {
  const normalizedStoreCurrency = storeCurrency.trim().toUpperCase() || "USD";
  const defaultCountry = React.useMemo(
    () => getDefaultCountryForCurrency(normalizedStoreCurrency),
    [normalizedStoreCurrency]
  );

  const [countryCode, setCountryCodeState] = React.useState<string>(
    defaultCountry.code
  );
  const [rates, setRates] = React.useState<Record<string, number>>({
    [normalizedStoreCurrency]: 1,
  });
  const [isLoadingRates, setIsLoadingRates] = React.useState(true);

  React.useEffect(() => {
    let active = true;

    const savedCode = (() => {
      try {
        return window.localStorage.getItem(COUNTRY_STORAGE_KEY);
      } catch {
        return null;
      }
    })();

    const validSaved = getCountryByCode(savedCode);
    const clientCountry = validSaved?.code ?? detectCountryFromBrowser();

    fetch(`/api/currency?base=${encodeURIComponent(normalizedStoreCurrency)}`)
      .then((res) => (res.ok ? (res.json() as Promise<CurrencyApiPayload>) : null))
      .then((data) => {
        if (!active) return;

        if (data?.rates) {
          setRates(data.rates);
        }

        setCountryCodeState(clientCountry ?? defaultCountry.code);
      })
      .catch(() => {
        if (!active) return;
        setCountryCodeState(clientCountry ?? defaultCountry.code);
      })
      .finally(() => {
        if (!active) return;
        setIsLoadingRates(false);
      });

    return () => {
      active = false;
    };
  }, [normalizedStoreCurrency, defaultCountry.code]);

  const setCountryCode = React.useCallback((code: string) => {
    const matched = getCountryByCode(code);
    if (!matched) return;
    setCountryCodeState(matched.code);
    try {
      window.localStorage.setItem(COUNTRY_STORAGE_KEY, matched.code);
    } catch {
      // Ignore storage failures in private browsing modes.
    }
  }, []);

  const country = React.useMemo(
    () => getCountryByCode(countryCode) ?? defaultCountry,
    [countryCode, defaultCountry]
  );

  const exchangeRate = React.useMemo(() => {
    if (country.currency === normalizedStoreCurrency) return 1;
    const rate = rates[country.currency];
    return typeof rate === "number" && Number.isFinite(rate) && rate > 0
      ? rate
      : 1;
  }, [country.currency, normalizedStoreCurrency, rates]);

  const isConverted =
    country.currency !== normalizedStoreCurrency &&
    typeof rates[country.currency] === "number" &&
    rates[country.currency] > 0;

  const convert = React.useCallback(
    (amount: number) =>
      convertCurrencyAmount(
        amount,
        rates,
        normalizedStoreCurrency,
        country.currency
      ),
    [rates, normalizedStoreCurrency, country.currency]
  );

  const format = React.useCallback(
    (amount: number) => {
      if (!isConverted) {
        return formatCurrencyAmount(
          amount,
          normalizedStoreCurrency,
          defaultCountry.locale
        );
      }
      return formatCurrencyAmount(
        convertCurrencyAmount(
          amount,
          rates,
          normalizedStoreCurrency,
          country.currency
        ),
        country.currency,
        country.locale
      );
    },
    [
      isConverted,
      rates,
      normalizedStoreCurrency,
      defaultCountry.locale,
      country.currency,
      country.locale,
    ]
  );

  const formatStoreAmount = React.useCallback(
    (amount: number) =>
      formatCurrencyAmount(
        amount,
        normalizedStoreCurrency,
        defaultCountry.locale
      ),
    [normalizedStoreCurrency, defaultCountry.locale]
  );

  const value = React.useMemo<CurrencyContextValue>(
    () => ({
      country,
      countries: COUNTRY_CURRENCY_LIST,
      storeCurrency: normalizedStoreCurrency,
      exchangeRate,
      isConverted,
      isLoadingRates,
      setCountryCode,
      convert,
      format,
      formatStoreAmount,
    }),
    [
      country,
      normalizedStoreCurrency,
      exchangeRate,
      isConverted,
      isLoadingRates,
      setCountryCode,
      convert,
      format,
      formatStoreAmount,
    ]
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = React.useContext(CurrencyContext);
  if (!context) {
    throw new Error("useCurrency must be used within a CurrencyProvider");
  }
  return context;
}
