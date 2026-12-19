export const apiKeyStatus = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  EXPIRED: "EXPIRED",
};

export const invoiceScope = {
  INVOICE_READ: "invoice:read",
  INVOICE_WRITE: "invoice:write",
  INVOICE_DELETE: "invoice:delete",
};

export const productScope = {
  PRODUCT_READ: "product:read",
  PRODUCT_WRITE: "product:write",
  PRODUCT_DELETE: "product:delete",
};

export const categoryScope = {
  CATEGORY_READ: "category:read",
  CATEGORY_WRITE: "category:write",
  CATEGORY_DELETE: "category:delete",
};

export const customerScope = {
  CUSTOMER_READ: "customer:read",
  CUSTOMER_WRITE: "customer:write",
  CUSTOMER_DELETE: "customer:delete",
  CUSTOMER_AUTH: "customer:auth",
};

export const orderScope = {
  ORDER_READ: "order:read",
  ORDER_CREATE: "order:create",
  ORDER_WRITE: "order:write",
  ORDER_DELETE: "order:delete",
};

export const apiKeyScope = {
  READ: "read",
  WRITE: "write",
  DELETE: "delete",
  ADMIN: "admin",
  INVOICE_ALL: "invoice:all",
  PRODUCT_ALL: "product:all",
  CATEGORY_ALL: "category:all",
  CUSTOMER_ALL: "customer:all",
  ORDER_ALL: "order:all",
  ...invoiceScope,
  ...productScope,
  ...categoryScope,
  ...customerScope,
  ...orderScope,
};

export type ApiKeyScope = (typeof apiKeyScope)[keyof typeof apiKeyScope];
export const apiKeyScopeList = Object.values(apiKeyScope);
