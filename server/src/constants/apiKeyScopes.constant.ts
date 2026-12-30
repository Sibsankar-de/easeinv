import { ApiKeyScope } from "../enums/apiKey.enum";

export const STORE_READ_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.STORE_READ,
];

export const INVENTORY_READ_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.PRODUCT_READ,
];

export const CATEGORY_READ_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.CATEGORY_READ,
];

export const COLLECTION_READ_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.COLLECTION_READ,
];

export const CUSTOMER_AUTH_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.CUSTOMER_AUTH,
];

export const ORDER_READ_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.ORDER_READ,
];

/** Includes order:read because keys created before shipping:read rely on it. */
export const SHIPPING_READ_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.SHIPPING_READ,
  ApiKeyScope.ORDER_READ,
];

export const ORDER_CREATE_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.ORDER_CREATE,
];

export const COUPON_VALIDATE_SCOPES: ApiKeyScope[] = [
  ApiKeyScope.ADMIN,
  ApiKeyScope.COUPON_VALIDATE,
];

