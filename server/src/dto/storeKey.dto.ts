import { StoreKey, StoreKeyEnvironment } from "@prisma/client";

export const storeKeySelect = {
  id: true,
  storeId: true,
  environment: true,
  key: true,
  rotationAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface StoreKeyDto {
  id: string;
  storeId: string;
  environment: StoreKeyEnvironment;
  key: string;
  rotationAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const toStoreKeyDto = (storeKey: StoreKey): StoreKeyDto => ({
  id: storeKey.id,
  storeId: storeKey.storeId,
  environment: storeKey.environment,
  key: storeKey.key,
  rotationAt: storeKey.rotationAt,
  createdAt: storeKey.createdAt,
  updatedAt: storeKey.updatedAt,
});
