export const apiKeyStatus = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  EXPIRED: "EXPIRED",
};

export const storeScope = {
  STORE_READ: "store:read",
};

export const productScope = {
  PRODUCT_READ: "product:read",
};

export const categoryScope = {
  CATEGORY_READ: "category:read",
};

export const collectionScope = {
  COLLECTION_READ: "collection:read",
};

export const customerScope = {
  CUSTOMER_AUTH: "customer:auth",
};

export const orderScope = {
  ORDER_READ: "order:read",
  ORDER_CREATE: "order:create",
  COUPON_VALIDATE: "coupon:validate",
};

export const shippingScope = {
  SHIPPING_READ: "shipping:read",
};

export const apiKeyScope = {
  ADMIN: "admin",
  ...storeScope,
  ...productScope,
  ...categoryScope,
  ...collectionScope,
  ...customerScope,
  ...orderScope,
  ...shippingScope,
};

export type ApiKeyScope = (typeof apiKeyScope)[keyof typeof apiKeyScope];
export const apiKeyScopeList = Object.values(apiKeyScope);
