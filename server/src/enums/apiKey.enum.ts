export enum ApiKeyStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  EXPIRED = "EXPIRED",
}

export const apiKeyStatusList = Object.values(ApiKeyStatus) as [
  string,
  ...string[],
];

export enum ApiKeyScope {
  STORE_READ = "store:read",
  PRODUCT_READ = "product:read",
  CATEGORY_READ = "category:read",
  COLLECTION_READ = "collection:read",
  CUSTOMER_AUTH = "customer:auth",
  ORDER_READ = "order:read",
  SHIPPING_READ = "shipping:read",
  ORDER_CREATE = "order:create",
  COUPON_VALIDATE = "coupon:validate",
  ADMIN = "admin",
}

export const apiKeyScopeList = Object.values(ApiKeyScope) as [
  string,
  ...string[],
];
