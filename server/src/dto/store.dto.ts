import { Store, StoreSettings } from "@prisma/client";
import { productSeoConverter } from "../converters/product.converter";
import { onlineStoreContactConverter } from "../converters/store.converter";
import { ProductSeoDto } from "../schemas/product.schema";
import { OnlineStoreContactDto } from "../schemas/store.schema";

export type StoreWithSettings = Store & {
  settings: StoreSettings | null;
};

export interface StoreBankDetailsDto {
  accountName: string;
  accountNumber: string;
  bankName: string;
  bankCode: string;
}

export interface StoreSettingsResponseDto {
  id: string;
  storeId: string;
  invoiceStoreName: string;
  invoiceStoreAddress: string;
  invoiceFooterNote: string;
  invoiceStoreLogoUrl: string;
  enableInventoryTracking: boolean;
  roundupInvoiceTotal: boolean;
  enableFastBilling: boolean;
  enableExternalCustomerAuth: boolean;
  defaultPaymentMethod: string;
  defaultDiscountRate: number;
  defaultTaxRate: number;
  invoiceNumberPrefix: string;
  invoicePaymentQrCode: string;
  invoiceBankDetails?: StoreBankDetailsDto;
  customUnits: { key: string; value: string }[];
  onlineStoreFaviconUrl: string;
  onlineStoreContact: OnlineStoreContactDto;
  onlineStoreSeo: ProductSeoDto;
  autoAnswerQuestions: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreResponseDto {
  id: string;
  name: string;
  ownerId: string;
  type: string;
  status: string;
  currencyCode: string;
  contactNo?: string;
  contactEmail?: string;
  addressLine: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  registrationNumber?: string;
  website?: string;
  logoUrl?: string;
  lastInvoiceNumber?: string;
  settings: StoreSettingsResponseDto | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreSummaryResponseDto {
  id: string;
  name: string;
  type: string;
  status: string;
  currencyCode: string;
  country: string;
  contactEmail?: string;
  contactNo?: string;
  role: string;
  createdAt: Date;
}

export interface ExternalStoreResponseDto {
  name: string;
  currencyCode: string;
  country: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  contact: {
    email: string | null;
    phone: string | null;
    address: string | null;
    supportHours: string | null;
  };
  seo: {
    title: string | null;
    description: string | null;
    keywords: string[];
  };
}

export interface WorkerStoreResponseDto extends ExternalStoreResponseDto {
  id: string;
}

export const toStoreSettingsDto = (
  settings: StoreSettings,
): StoreSettingsResponseDto => ({
  id: settings.id,
  storeId: settings.storeId,
  invoiceStoreName: settings.invoiceStoreName,
  invoiceStoreAddress: settings.invoiceStoreAddress,
  invoiceFooterNote: settings.invoiceFooterNote,
  invoiceStoreLogoUrl: settings.invoiceStoreLogoUrl,
  enableInventoryTracking: settings.enableInventoryTracking,
  roundupInvoiceTotal: settings.roundupInvoiceTotal,
  enableFastBilling: settings.enableFastBilling,
  enableExternalCustomerAuth: settings.enableExternalCustomerAuth,
  defaultPaymentMethod: settings.defaultPaymentMethod,
  defaultDiscountRate: settings.defaultDiscountRate,
  defaultTaxRate: settings.defaultTaxRate,
  invoiceNumberPrefix: settings.invoiceNumberPrefix,
  invoicePaymentQrCode: settings.invoicePaymentQrCode,
  invoiceBankDetails: settings.invoiceBankDetails
    ? (settings.invoiceBankDetails as unknown as StoreBankDetailsDto)
    : undefined,
  customUnits: (settings.customUnits as { key: string; value: string }[]) ?? [],
  onlineStoreFaviconUrl: settings.onlineStoreFaviconUrl,
  onlineStoreContact: onlineStoreContactConverter(settings.onlineStoreContact),
  onlineStoreSeo: productSeoConverter(settings.onlineStoreSeo),
  autoAnswerQuestions: settings.autoAnswerQuestions,
  createdAt: settings.createdAt,
  updatedAt: settings.updatedAt,
});

export const toStoreDto = (
  store: StoreWithSettings,
  role: string,
): StoreResponseDto => ({
  id: store.id,
  name: store.name,
  ownerId: store.ownerId,
  type: store.type,
  status: store.status,
  currencyCode: store.currencyCode,
  contactNo: store.contactNo ?? undefined,
  contactEmail: store.contactEmail ?? undefined,
  addressLine: store.addressLine,
  city: store.city,
  state: store.state,
  zipCode: store.zipCode,
  country: store.country,
  registrationNumber: store.registrationNumber ?? undefined,
  website: store.website ?? undefined,
  logoUrl: store.logoUrl ?? undefined,
  lastInvoiceNumber: store.lastInvoiceNumber ?? undefined,
  settings: store.settings ? toStoreSettingsDto(store.settings) : null,
  role,
  createdAt: store.createdAt,
  updatedAt: store.updatedAt,
});

const formatStoreAddress = (store: Store): string =>
  [store.addressLine, store.city, store.state, store.zipCode, store.country]
    .filter(Boolean)
    .join(", ");

/** Public: holds only what the owner entered for the online store, never the general contact details. */
export const toExternalStoreDto = (
  store: Store & { settings?: StoreSettings | null },
): ExternalStoreResponseDto => {
  const { settings } = store;
  const contact = onlineStoreContactConverter(settings?.onlineStoreContact);
  const seo = productSeoConverter(settings?.onlineStoreSeo);

  return {
    name: store.name,
    currencyCode: store.currencyCode,
    country: store.country,
    logoUrl: store.logoUrl || settings?.invoiceStoreLogoUrl || null,
    faviconUrl: settings?.onlineStoreFaviconUrl || null,
    contact: {
      email: contact.email || null,
      phone: contact.phone || null,
      address: contact.address || null,
      supportHours: contact.supportHours || null,
    },
    seo: {
      title: seo.title || null,
      description: seo.description || null,
      keywords: seo.keywords,
    },
  };
};

/** Contact fields left empty in the online store settings use the general store details. */
export const toWorkerStoreDto = (
  store: StoreWithSettings,
): WorkerStoreResponseDto => {
  const details = toExternalStoreDto(store);
  return {
    id: store.id,
    ...details,
    contact: {
      ...details.contact,
      email: details.contact.email || store.contactEmail || null,
      phone: details.contact.phone || store.contactNo || null,
      address: details.contact.address || formatStoreAddress(store) || null,
    },
  };
};

export const toStoreSummaryDto = (
  storeWithRole: Store,
  role: string,
): StoreSummaryResponseDto => ({
  id: storeWithRole.id,
  name: storeWithRole.name,
  type: storeWithRole.type,
  status: storeWithRole.status,
  currencyCode: storeWithRole.currencyCode,
  country: storeWithRole.country,
  contactEmail: storeWithRole.contactEmail ?? undefined,
  contactNo: storeWithRole.contactNo ?? undefined,
  role: role,
  createdAt: storeWithRole.createdAt,
});
