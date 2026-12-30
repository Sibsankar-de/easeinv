/**
 * API Explorer — endpoint definitions.
 * Derived from the real server routes/controllers/schemas.
 * No mock data — only structure, params, scopes, and example bodies.
 */

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";
export type ApiCollection =
  | "store"
  | "products"
  | "categories"
  | "collections"
  | "customers"
  | "orders";

export interface ApiParam {
  name: string;
  type: "string" | "integer" | "boolean" | "number";
  required: boolean;
  desc: string;
  in: "query" | "path";
  defaultToCurrentUrl?: boolean;
}

export interface ApiBodyField {
  name: string;
  type: string;
  required: boolean;
  desc: string;
}

export interface ApiResponseSpec {
  status: number;
  description: string;
  headers?: Record<string, string>;
  template?: object | null;
}

export interface ApiEndpoint {
  id: string;
  method: HttpMethod;
  /** Full server path e.g. /api/v1/inventory/products/:slug */
  path: string;
  name: string;
  description: string;
  collection: ApiCollection;
  /** Required API key scopes */
  scopes: string[];
  params?: ApiParam[];
  bodyFields?: ApiBodyField[];
  /** Default body object shown in the playground (for POST/PATCH) */
  defaultBody?: object;
  /** Swagger-like response templates (key: type) shown in API reference docs */
  responses?: ApiResponseSpec[];
}

// ---------------------------------------------------------------------------
// Scope constants (mirrors server/src/constants/apiKeyScopes.constant.ts)
// ---------------------------------------------------------------------------
const STORE_READ_SCOPES = ["admin", "store:read"];

const PRODUCT_READ_SCOPES = ["admin", "product:read"];

const CATEGORY_READ_SCOPES = ["admin", "category:read"];

const COLLECTION_READ_SCOPES = ["admin", "collection:read"];

const CUSTOMER_AUTH_SCOPES = ["admin", "customer:auth"];

const ORDER_READ_SCOPES = ["admin", "order:read"];
const SHIPPING_READ_SCOPES = ["admin", "shipping:read", "order:read"];
const ORDER_CREATE_SCOPES = ["admin", "order:create"];
const COUPON_VALIDATE_SCOPES = ["admin", "coupon:validate"];

// Endpoint definitions
export const API_ENDPOINTS: ApiEndpoint[] = [
  // Store
  {
    id: "get-store",
    method: "GET",
    path: "/api/v1/store",
    name: "Get Store",
    description:
      "Retrieve the public details of the store the API key belongs to: name, currency, branding, contact details, and SEO details. Contact and SEO details come from the online store settings. Details that are not set are null, and keywords is an empty list.",
    collection: "store",
    scopes: STORE_READ_SCOPES,
    responses: [
      {
        status: 200,
        description: "Store details fetched.",
        template: {
          statuscode: "number",
          success: "boolean",
          messege: "string",
          data: {
            name: "string",
            currencyCode: "string",
            country: "string",
            logoUrl: "string | null",
            faviconUrl: "string | null",
            contact: {
              email: "string | null",
              phone: "string | null",
              address: "string | null",
              supportHours: "string | null",
            },
            seo: {
              title: "string | null",
              description: "string | null",
              keywords: ["string"],
            },
          },
        },
      },
    ],
  },

  // Products
  {
    id: "list-products",
    method: "GET",
    path: "/api/v1/inventory/products",
    name: "List Products",
    description:
      "Retrieve a paginated list of product summaries in your store's inventory, including thumbnailUrl, calculated single-qty base-unit price, averageRating, reviewCount, and assigned collections. Supports pagination, sorting, and optional filtering by category or collection.",
    collection: "products",
    scopes: PRODUCT_READ_SCOPES,
    params: [
      {
        name: "page",
        type: "integer",
        required: false,
        desc: "Page number (default: 1).",
        in: "query",
      },
      {
        name: "limit",
        type: "integer",
        required: false,
        desc: "Items per page (default: 20).",
        in: "query",
      },
      {
        name: "query",
        type: "string",
        required: false,
        desc: "Search query to filter products by name or SKU.",
        in: "query",
      },
      {
        name: "sortBy",
        type: "string",
        required: false,
        desc: "Field to sort by: createdAt, updatedAt, name, sku, mrp, averageRating, or reviewCount (default: createdAt).",
        in: "query",
      },
      {
        name: "sortOrder",
        type: "string",
        required: false,
        desc: "Sort direction: asc or desc.",
        in: "query",
      },
      {
        name: "categoryId",
        type: "string",
        required: false,
        desc: "Filter products by category ID.",
        in: "query",
      },
      {
        name: "collectionId",
        type: "string",
        required: false,
        desc: "Filter products by collection ID.",
        in: "query",
      },
    ],
  },
  {
    id: "get-product",
    method: "GET",
    path: "/api/v1/inventory/products/:slug",
    name: "Get Product",
    description:
      "Retrieve full details of a single product by its slug or UUID. If the parameter is a valid UUID, it looks up by ID first (falling back to slug); otherwise it looks up by slug. Includes overall averageRating (out of 5) and reviewCount.",
    collection: "products",
    scopes: PRODUCT_READ_SCOPES,
    params: [
      {
        name: "slug",
        type: "string",
        required: true,
        desc: "The product slug or unique UUID.",
        in: "path",
      },
    ],
  },
  {
    id: "list-product-reviews",
    method: "GET",
    path: "/api/v1/inventory/products/:productId/reviews",
    name: "List Product Reviews",
    description:
      "Retrieve paginated verified customer reviews for a product along with its overall rating summary and 1-to-5 star breakdown.",
    collection: "products",
    scopes: PRODUCT_READ_SCOPES,
    params: [
      {
        name: "productId",
        type: "string",
        required: true,
        desc: "The unique ID of the product.",
        in: "path",
      },
      {
        name: "page",
        type: "integer",
        required: false,
        desc: "Page number (default: 1).",
        in: "query",
      },
      {
        name: "limit",
        type: "integer",
        required: false,
        desc: "Items per page (default: 10, max: 100).",
        in: "query",
      },
      {
        name: "rating",
        type: "integer",
        required: false,
        desc: "Filter reviews by exact star rating (1 to 5).",
        in: "query",
      },
      {
        name: "sortBy",
        type: "string",
        required: false,
        desc: "Field to sort by: createdAt or rating (default: createdAt).",
        in: "query",
      },
      {
        name: "sortOrder",
        type: "string",
        required: false,
        desc: "Sort direction: asc or desc (default: desc).",
        in: "query",
      },
    ],
    responses: [
      {
        status: 200,
        description: "Product reviews and rating summary fetched.",
        template: {
          statuscode: "number",
          success: "boolean",
          messege: "string",
          data: {
            summary: {
              averageRating: "number",
              totalReviews: "number",
              ratingBreakdown: {
                1: "number",
                2: "number",
                3: "number",
                4: "number",
                5: "number",
              },
            },
            docs: [
              {
                id: "string (uuid)",
                productId: "string (uuid)",
                customerName: "string",
                rating: "number (1-5)",
                title: "string | null",
                comment: "string",
                isVerifiedPurchase: "boolean",
                createdAt: "string (ISO date)",
              },
            ],
            totalDocs: "number",
            limit: "number",
            page: "number",
            totalPages: "number",
            hasNextPage: "boolean",
            hasPrevPage: "boolean",
          },
        },
      },
    ],
  },
  {
    id: "search-products",
    method: "GET",
    path: "/api/v1/inventory/products/search",
    name: "Search Products",
    description:
      "Full-text search across your store's products by name or SKU.",
    collection: "products",
    scopes: PRODUCT_READ_SCOPES,
    params: [
      {
        name: "query",
        type: "string",
        required: false,
        desc: "Search term to match against product name and SKU.",
        in: "query",
      },
    ],
  },

  // Categories
  {
    id: "list-categories",
    method: "GET",
    path: "/api/v1/inventory/categories",
    name: "List Categories",
    description: "Retrieve all product categories for your store.",
    collection: "categories",
    scopes: CATEGORY_READ_SCOPES,
  },

  // Collections
  {
    id: "list-collections",
    method: "GET",
    path: "/api/v1/inventory/collections",
    name: "List Collections",
    description:
      "Retrieve a paginated list of curated product collections for your store, including slug, description, thumbnail URL, and product count.",
    collection: "collections",
    scopes: COLLECTION_READ_SCOPES,
    params: [
      {
        name: "page",
        type: "integer",
        required: false,
        desc: "Page number (default: 1).",
        in: "query",
      },
      {
        name: "limit",
        type: "integer",
        required: false,
        desc: "Items per page (default: 20, max: 100).",
        in: "query",
      },
      {
        name: "query",
        type: "string",
        required: false,
        desc: "Search collections by name or slug.",
        in: "query",
      },
      {
        name: "sortBy",
        type: "string",
        required: false,
        desc: "Field to sort by: name, createdAt, or updatedAt (default: createdAt).",
        in: "query",
      },
      {
        name: "sortOrder",
        type: "string",
        required: false,
        desc: "Sort direction: asc or desc (default: desc).",
        in: "query",
      },
    ],
    responses: [
      {
        status: 200,
        description: "Paginated collections fetched.",
        template: {
          statuscode: "number",
          success: "boolean",
          messege: "string",
          data: {
            docs: [
              {
                id: "string (uuid)",
                storeId: "string (uuid)",
                name: "string",
                slug: "string",
                description: "string | null",
                thumbnailImageId: "string (uuid) | null",
                thumbnailUrl: "string | null",
                thumbnailName: "string | null",
                productCount: "number",
                createdAt: "string (ISO date)",
                updatedAt: "string (ISO date)",
              },
            ],
            totalDocs: "number",
            limit: "number",
            page: "number",
            totalPages: "number",
            hasNextPage: "boolean",
            hasPrevPage: "boolean",
          },
        },
      },
    ],
  },
  {
    id: "get-collection",
    method: "GET",
    path: "/api/v1/inventory/collections/:identifier",
    name: "Get Collection",
    description:
      "Retrieve details for a single collection by its URL slug or UUID. If the parameter is a valid UUID, it looks up by ID first (falling back to slug); otherwise it looks up by slug.",
    collection: "collections",
    scopes: COLLECTION_READ_SCOPES,
    params: [
      {
        name: "identifier",
        type: "string",
        required: true,
        desc: "The collection slug or unique UUID.",
        in: "path",
      },
    ],
    responses: [
      {
        status: 200,
        description: "Collection details fetched.",
        template: {
          statuscode: "number",
          success: "boolean",
          messege: "string",
          data: {
            id: "string (uuid)",
            storeId: "string (uuid)",
            name: "string",
            slug: "string",
            description: "string | null",
            thumbnailImageId: "string (uuid) | null",
            thumbnailUrl: "string | null",
            thumbnailName: "string | null",
            productCount: "number",
            createdAt: "string (ISO date)",
            updatedAt: "string (ISO date)",
          },
        },
      },
    ],
  },

  // Customers
  {
    id: "authenticate-customer",
    method: "GET",
    path: "/api/v1/customers/authenticate",
    name: "Start Customer Auth",
    description:
      "Validate your request and respond with a 302 redirect to the hosted OTP login/signup page. Requires external customer authentication to be enabled in Settings → Customers.",
    collection: "customers",
    scopes: CUSTOMER_AUTH_SCOPES,
    params: [
      {
        name: "redirect_url",
        type: "string",
        required: true,
        desc: "Valid http/https callback URL where the customer is redirected with ?token=<sessionToken>.",
        in: "query",
        defaultToCurrentUrl: true,
      },
    ],
    responses: [
      {
        status: 302,
        description: "Redirects the customer to the hosted OTP sign-in/sign-up page.",
        headers: {
          Location: "string (URL)",
        },
      },
    ],
  },
  {
    id: "verify-customer-session",
    method: "GET",
    path: "/api/v1/customers/authenticate/session",
    name: "Verify Customer Session",
    description:
      "Validate a customer session token (pass via x-customer-token header or token query parameter) and return the customer profile.",
    collection: "customers",
    scopes: CUSTOMER_AUTH_SCOPES,
    params: [
      {
        name: "token",
        type: "string",
        required: false,
        desc: "Customer session token (alternatively pass via x-customer-token header).",
        in: "query",
      },
    ],
    responses: [
      {
        status: 200,
        description: "Customer session is valid.",
        template: {
          statuscode: "number",
          success: "boolean",
          messege: "string",
          data: {
            customer: {
              id: "string (uuid)",
              storeId: "string (uuid)",
              name: "string",
              phoneNumber: "string",
              email: "string",
              address: "string",
              totalDue: "number",
              advance: "number",
              createdAt: "string (ISO date)",
              updatedAt: "string (ISO date)",
              totalInvoices: "number",
              dueCount: "number",
            },
            expiresAt: "string (ISO date)",
          },
        },
      },
    ],
  },
  {
    id: "logout-customer-session",
    method: "POST",
    path: "/api/v1/customers/authenticate/logout",
    name: "Logout Customer Session",
    description:
      "Revoke an active customer session token (pass via x-customer-token header or request body token field).",
    collection: "customers",
    scopes: CUSTOMER_AUTH_SCOPES,
    bodyFields: [
      {
        name: "token",
        type: "string",
        required: false,
        desc: "Customer session token (alternatively pass via x-customer-token header).",
      },
    ],
    defaultBody: {
      token: "YOUR_SESSION_TOKEN",
    },
    responses: [
      {
        status: 200,
        description: "Customer session revoked successfully.",
        template: {
          statuscode: "number",
          success: "boolean",
          messege: "string",
          data: null,
        },
      },
    ],
  },

  // Orders
  {
    id: "check-product-deliverability",
    method: "POST",
    path: "/api/v1/orders/check-deliverability",
    name: "Check Product Deliverability",
    description:
      "Check whether a product can be delivered to a given location (pincode, city, state, country) against its assigned shipping profiles or deliver-to-all-locations setting.",
    collection: "orders",
    scopes: SHIPPING_READ_SCOPES,
    bodyFields: [
      {
        name: "productId",
        type: "string",
        required: true,
        desc: "UUID of the product to check deliverability for.",
      },
      {
        name: "pincode",
        type: "string",
        required: false,
        desc: "Destination postal code / pincode.",
      },
      {
        name: "city",
        type: "string",
        required: false,
        desc: "Destination city name.",
      },
      {
        name: "state",
        type: "string",
        required: false,
        desc: "Destination state or province name/code.",
      },
      {
        name: "country",
        type: "string",
        required: false,
        desc: "Destination country name or ISO code.",
      },
    ],
    defaultBody: {
      productId: "YOUR_PRODUCT_UUID",
      pincode: "700001",
      city: "Kolkata",
      state: "West Bengal",
      country: "India",
    },
  },
  {
    id: "verify-coupon",
    method: "POST",
    path: "/api/v1/orders/verify-coupon",
    name: "Verify Coupon",
    description:
      "Validate a coupon code against cart/order items (without creating an order or incrementing usage count) and return coupon details with the calculated discount amount.",
    collection: "orders",
    scopes: COUPON_VALIDATE_SCOPES,
    bodyFields: [
      {
        name: "couponCode",
        type: "string",
        required: true,
        desc: "Coupon code to verify (case-insensitive).",
      },
      {
        name: "customerId",
        type: "string",
        required: false,
        desc: "Optional customer UUID to enforce per-customer usage limits.",
      },
      {
        name: "items",
        type: "array",
        required: true,
        desc: "Array of order items with productId, positive netQuantity, optional stockUnit, and variantId (required when the product has variants).",
      },
    ],
    defaultBody: {
      couponCode: "WELCOME10",
      customerId: "YOUR_CUSTOMER_UUID",
      items: [
        {
          productId: "YOUR_PRODUCT_UUID",
          netQuantity: 2,
          stockUnit: "pcs",
          variantId: "YOUR_VARIANT_UUID",
        },
      ],
    },
    responses: [
      {
        status: 200,
        description: "Coupon is valid and discount preview calculated.",
        template: {
          statuscode: "number",
          success: "boolean",
          messege: "string",
          data: {
            valid: "boolean",
            coupon: {
              id: "string (uuid)",
              code: "string",
              name: "string",
              description: "string | null",
              discountType: "PERCENT | FIXED",
              discountValue: "number",
              maxDiscount: "number | null",
              minOrderValue: "number | null",
              useAllCategories: "boolean",
              startsAt: "string (ISO date) | null",
              endsAt: "string (ISO date) | null",
            },
            subtotal: "number",
            applicableSubtotal: "number",
            discountAmount: "number",
            discountedSubtotal: "number",
            applicableProductIds: ["string (uuid)"],
          },
        },
      },
    ],
  },
  {
    id: "calculate-order-shipping",
    method: "POST",
    path: "/api/v1/orders/calculate-shipping",
    name: "Calculate Order Shipping",
    description:
      "Pre-calculate applicable shipping rates for an order based on customer delivery address, items, and active shipping profiles / delivery zones.",
    collection: "orders",
    scopes: SHIPPING_READ_SCOPES,
    bodyFields: [
      {
        name: "shippingAddress",
        type: "object",
        required: true,
        desc: "Destination shipping address containing addressLine, country, and optional city, state, pincode.",
      },
      {
        name: "items",
        type: "array",
        required: true,
        desc: "Array of order items with productId and positive netQuantity.",
      },
    ],
    defaultBody: {
      shippingAddress: {
        addressLine: "123 Market St, Suite 400",
        city: "San Francisco",
        state: "California",
        pincode: "94103",
        country: "United States",
      },
      items: [
        {
          productId: "YOUR_PRODUCT_UUID",
          netQuantity: 2,
        },
      ],
    },
  },
  {
    id: "list-orders",
    method: "GET",
    path: "/api/v1/orders",
    name: "List Orders",
    description:
      "Retrieve a paginated list of customer orders with optional status, search query, and customer filtering. Server-side only: keys with Allow Client Request enabled are rejected with 403.",
    collection: "orders",
    scopes: ORDER_READ_SCOPES,
    params: [
      {
        name: "page",
        type: "integer",
        required: false,
        desc: "Page number (default: 1).",
        in: "query",
      },
      {
        name: "limit",
        type: "integer",
        required: false,
        desc: "Items per page (default: 10).",
        in: "query",
      },
      {
        name: "query",
        type: "string",
        required: false,
        desc: "Search query to filter by order number or customer name.",
        in: "query",
      },
      {
        name: "status",
        type: "string",
        required: false,
        desc: "Filter by status: PENDING, PROCESSING, DISPATCHED, COMPLETED, or REJECTED.",
        in: "query",
      },
      {
        name: "customerId",
        type: "string",
        required: false,
        desc: "Filter orders for a specific customer ID.",
        in: "query",
      },
      {
        name: "sortBy",
        type: "string",
        required: false,
        desc: "Field to sort by (e.g. createdAt, totalAmount).",
        in: "query",
      },
      {
        name: "sortOrder",
        type: "string",
        required: false,
        desc: "Sort order: asc or desc.",
        in: "query",
      },
    ],
  },
  {
    id: "get-order",
    method: "GET",
    path: "/api/v1/orders/:orderId",
    name: "Get Order",
    description:
      "Retrieve full details of a specific order including linked customer, draft/issued invoice, bill items, and shipping metadata. Server-side only: keys with Allow Client Request enabled are rejected with 403.",
    collection: "orders",
    scopes: ORDER_READ_SCOPES,
    params: [
      {
        name: "orderId",
        type: "string",
        required: true,
        desc: "The unique ID of the order.",
        in: "path",
      },
    ],
  },
  {
    id: "create-order",
    method: "POST",
    path: "/api/v1/orders",
    name: "Create Order",
    description:
      "Place a new order for an existing customer with product line items and delivery address. Shipping fees, exact line item totals (without invoice roundup), and authoritative variant pricing are automatically calculated on the server using your saved prices, store shipping profiles and product variants. Prices, discounts, tax rate and paid amount are not accepted: any that are sent are ignored, discounts come only from a coupon, and new orders are unpaid.",
    collection: "orders",
    scopes: ORDER_CREATE_SCOPES,
    bodyFields: [
      {
        name: "customerId",
        type: "string",
        required: true,
        desc: "Valid customer UUID registered in the store.",
      },
      {
        name: "shippingAddress",
        type: "object",
        required: true,
        desc: "Destination shipping address object containing addressLine, country, and optional city, state, pincode.",
      },
      {
        name: "invoiceData",
        type: "object",
        required: true,
        desc: "Object with a billItems array containing productId, netQuantity, optional stockUnit (the product's base unit or one of its unit groups), and variantId (required when the product has variants). Optional invoiceNumber, issueDate and note. Exact pricing is always used (no roundup).",
      },
      {
        name: "couponCode",
        type: "string",
        required: false,
        desc: "Optional promotional coupon code to apply discount.",
      },
      {
        name: "note",
        type: "string",
        required: false,
        desc: "Customer delivery note or instructions.",
      },
      {
        name: "extraData",
        type: "object",
        required: false,
        desc: "Optional custom key-value metadata.",
      },
    ],
    defaultBody: {
      customerId: "YOUR_CUSTOMER_UUID",
      shippingAddress: {
        addressLine: "123 Market St, Suite 400",
        city: "San Francisco",
        state: "California",
        pincode: "94103",
        country: "United States",
      },
      couponCode: "WELCOME10",
      note: "Please deliver between 10am and 4pm",
      invoiceData: {
        billItems: [
          {
            productId: "YOUR_PRODUCT_UUID",
            netQuantity: 2,
            stockUnit: "pcs",
            variantId: "YOUR_VARIANT_UUID",
          },
        ],
      },
    },
  },
];

export const ENDPOINT_COLLECTIONS: {
  key: ApiCollection;
  title: string;
}[] = [
  { key: "store", title: "Store" },
  { key: "products", title: "Products" },
  { key: "categories", title: "Categories" },
  { key: "collections", title: "Collections" },
  { key: "customers", title: "Customers" },
  { key: "orders", title: "Orders" },
];
