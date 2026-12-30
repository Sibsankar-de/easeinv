# Easeinv External Storefront API Usage Guide

This document describes the **external** REST APIs exposed by the Easeinv backend (`server/`) for storefronts built in `web_builder`.

> **CRITICAL**: Only use the `/api/v1/*` endpoints documented below.

---

## Section: overview

### Base URL & Environment Variables

Configure both variables strictly on the **server side** (never prefix with `NEXT_PUBLIC_`, never expose them in client components or browser bundles):

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `EASEINV_API_URL` | Yes | `https://api.easeinv.app` | Base origin of the Easeinv API server (without trailing slash or `/api/v1`). |
| `STORE_API_KEY` | Yes | `ek_live_...` | Store-scoped API key sent in request headers. |

### Authentication

Every external endpoint requires a valid, `ACTIVE`, non-expired API key belonging to an active store. Send the key using **either** header:

```http
Authorization: Bearer <STORE_API_KEY>
```

or:

```http
x-api-key: <STORE_API_KEY>
```

#### API Key Scopes

| Scope | Grants Access To |
| --- | --- |
| `store:read` | Get store details |
| `product:read` | List products, search products, get product details, get product reviews |
| `category:read` | List store categories |
| `collection:read` | List store collections (paginated) and fetch a single collection by slug or ID |
| `customer:auth` | Initiate customer login, verify customer session, revoke customer session |
| `order:read` | List/search orders and get order details. Server-side keys only |
| `shipping:read` | Calculate shipping, check deliverability |
| `order:create` | Create new orders |
| `coupon:validate` | Verify coupon codes and preview discount amounts |
| `admin` | Wildcard scope granting access to all external endpoints |

### CORS & Security (BFF Pattern)

- Requests **without** an `Origin` header (server-to-server calls from Next.js Server Components, Route Handlers, or Server Actions) are always allowed.
- Requests **with** an `Origin` header (direct browser requests) are **blocked** unless the API key has `allowClientRequest: true` **and** the origin is listed in `whitelistedOrigins`.
- **Mandatory Pattern**: Always call Easeinv external APIs from the Next.js server layer (`src/services/*.ts`, `src/app/api/**/route.ts`, or Server Actions) and expose only safe storefront endpoints to the browser. Never expose `STORE_API_KEY` to client code.

### Response Envelopes

> **Pay close attention to exact field casing and spelling!** Success and error envelopes intentionally differ in the server implementation.

#### Success Envelope (`ApiResponse`)

```json
{
  "statuscode": 200,
  "data": {},
  "messege": "Products fetched",
  "success": true
}
```

- `statuscode` — lowercase `c`
- `messege` — spelled `messege` (with `e`, not `message`)
- `data` — endpoint-specific payload
- `success` — `true` for status codes `< 400`

#### Error Envelope (`errorMiddleware`)

```json
{
  "statusCode": 400,
  "success": false,
  "message": "Invalid API key",
  "errors": []
}
```

- `statusCode` — camelCase
- `message` — standard spelling
- `success` — `false`
- `errors` — array of validation/detail objects (may be empty)

#### Standard Paginated Payload

Paginated list endpoints return the following structure inside `response.data`:

```json
{
  "docs": [],
  "totalDocs": 0,
  "limit": 20,
  "page": 1,
  "totalPages": 0,
  "hasNextPage": false,
  "hasPrevPage": false
}
```

### Canonical Inventory Paths

All inventory, product, category, and review endpoints are mounted under `/api/v1/inventory`:

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v1/inventory/products` | List products (paginated summaries) |
| `GET /api/v1/inventory/products/search` | Search products (up to 10 summaries) |
| `GET /api/v1/inventory/products/:slug` | Get full product details by slug or UUID |
| `GET /api/v1/inventory/products/:productId/reviews` | Get paginated product reviews and summary |
| `GET /api/v1/inventory/categories` | List store categories |
| `GET /api/v1/inventory/collections` | List store collections (paginated) |
| `GET /api/v1/inventory/collections/:identifier` | Get collection details by slug or UUID |

---

## Section: store

### Get Store Details

- **Endpoint**: `GET /api/v1/store`
- **Scope**: `store:read` (or `admin`)
- **When to use**: Never from storefront code. Store details are hard coded in the store config and returned by `getStoreConfig()`. To read the current values, call the `get_store_details` tool, then update the store config.
- **What it does**: Returns the public details of the API key's store.

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "name": "Aura Soundworks",
    "currencyCode": "INR",
    "country": "India",
    "logoUrl": "https://cdn.example.com/store_logo/logo.png",
    "faviconUrl": null,
    "contact": {
      "email": "support@example.com",
      "phone": "+91 5550000000",
      "address": "12 Park Street, Kolkata, India",
      "supportHours": null
    },
    "seo": {
      "title": "Aura Soundworks",
      "description": null,
      "keywords": ["headphones", "audio"]
    }
  },
  "messege": "Store fetched",
  "success": true
}
```

- The `get_store_details` tool also returns the store `id`, and fills an empty contact email, phone, and address from the general store details. This endpoint does not.
- `null` or an empty `keywords` list means the owner has not set the value.

---

## Section: products

### 1. List Products

- **Endpoint**: `GET /api/v1/inventory/products`
- **Scope**: `product:read` (or `admin`)
- **When to use**: Populating storefront catalogs, homepage featured grids, category listing pages, and paginated product tables.
- **What it does**: Returns a paginated list of product **summaries** belonging to the API key's store, optionally filtered by search text and category ID.

#### Query Parameters

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | number | `1` | 1-based page number |
| `limit` | number | `20` | Items per page |
| `query` | string | `""` | Case-insensitive match against `name`, `sku`, or `gtin` |
| `sortBy` | string | `"createdAt"` | `createdAt`, `updatedAt`, `name`, `sku`, `mrp`, `averageRating`, or `reviewCount`. Any other value returns `400` |
| `sortOrder` | `"asc" \| "desc"` | `"asc"` | Sort direction (`"desc"` or anything else treated as `"asc"`) |
| `categoryId` | string (UUID) | — | Filter products assigned to this category |
| `collectionId` | string (UUID) | — | Filter products assigned to this collection |

#### Response (`200 OK`)

`data` is `PaginatedResult<ProductSummaryResponseDto>`:

```json
{
  "statuscode": 200,
  "data": {
    "docs": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Wireless Studio Headphones",
        "slug": "wireless-studio-headphones",
        "sku": "WSH-001",
        "shortDescription": "Neutral studio sound signature.",
        "thumbnailUrl": "https://res.cloudinary.com/.../headphones.jpg",
        "price": 199,
        "mrp": 249,
        "totalStock": 34,
        "stockUnit": "pcs",
        "pricePerQuantity": [
          { "id": 1, "price": 199, "quantity": 1, "unit": "pcs" }
        ],
        "unitGroups": [],
        "stockStatus": "AVAILABLE",
        "averageRating": 4.8,
        "reviewCount": 14,
        "createdAt": "2026-01-15T10:00:00.000Z",
        "categories": [
          {
            "id": "660e8400-e29b-41d4-a716-446655440001",
            "storeId": "770e8400-e29b-41d4-a716-446655440002",
            "name": "Electronics",
            "createdAt": "2026-01-10T08:00:00.000Z",
            "updatedAt": "2026-01-10T08:00:00.000Z"
          }
        ],
        "collections": [
          {
            "id": "770e8400-e29b-41d4-a716-446655440011",
            "name": "Featured Audio",
            "slug": "featured-audio",
            "thumbnailUrl": "https://cdn.example.com/gallery_images/audio.jpg"
          }
        ]
      }
    ],
    "totalDocs": 1,
    "limit": 20,
    "page": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPrevPage": false
  },
  "messege": "Products fetched",
  "success": true
}
```

> **Important**: Summary items include `thumbnailUrl` and calculated single-quantity base-unit `price` (computed server-side from `pricePerQuantity` and `unitGroups` for `stockUnit`). They do **NOT** include `images`, `variants`, `variantOptions`, `description`, `seo`, or `deliverToAllLocations` — call `GET /api/v1/inventory/products/:slug` for full product details.
>
> **Important Pricing Note**: Always display `price` (or variant `price` on detail pages) as the customer selling price.

---

### 2. Search Products

- **Endpoint**: `GET /api/v1/inventory/products/search`
- **Scope**: `product:read` (or `admin`)
- **When to use**: Autocomplete search bars, instant header search, SKU/GTIN lookup.
- **What it does**: Searches up to **10** products by `name`, `sku`, or `gtin` (case-insensitive) and sorts results in-memory by relevance score (`gtin` prefix +100, `sku` prefix +50, `name` match +10).

#### Query Parameters

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| `query` | string | `""` | Search term (URL-encoded) |

#### Response (`200 OK`)

`data` is `ProductSummaryResponseDto[]` (NOT paginated):

```json
{
  "statuscode": 200,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Wireless Studio Headphones",
      "slug": "wireless-studio-headphones",
      "sku": "WSH-001",
      "shortDescription": "Neutral studio sound signature.",
      "thumbnailUrl": "https://res.cloudinary.com/.../headphones.jpg",
      "price": 199,
      "mrp": 249,
      "totalStock": 34,
      "stockUnit": "pcs",
      "pricePerQuantity": [
        { "id": 1, "price": 199, "quantity": 1, "unit": "pcs" }
      ],
      "unitGroups": [],
      "stockStatus": "AVAILABLE",
      "averageRating": 4.8,
      "reviewCount": 14,
      "createdAt": "2026-01-15T10:00:00.000Z",
      "categories": [],
      "collections": []
    }
  ],
  "messege": "Products fetched",
  "success": true
}
```

---

### 3. Get Product by Slug or ID

- **Endpoint**: `GET /api/v1/inventory/products/:slug`
- **Scope**: `product:read` (or `admin`)
- **When to use**: Product detail pages (by URL slug or UUID), loading full galleries, variants, rich description, SEO metadata, `deliverToAllLocations`, and `shippingProfiles`.
- **What it does**: Returns the full populated `ProductResponseDto` for a product belonging to the API key's store. If `:slug` is a valid UUID, it looks up by `id` first and falls back to `slug`; otherwise it looks up directly by `slug`.

#### Path Parameters

| Param | Type | Description |
| --- | --- | --- |
| `slug` | string | Product URL slug or product UUID (UUID lookup falls back to slug) |

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "storeId": "770e8400-e29b-41d4-a716-446655440002",
    "name": "Wireless Studio Headphones",
    "slug": "wireless-studio-headphones",
    "sku": "WSH-001",
    "gtin": "01234567890128",
    "barcodeType": "GTIN",
    "shortDescription": "Neutral studio sound signature.",
    "description": "<p>Full HTML or Markdown product description.</p>",
    "thumbnailImageId": "880e8400-e29b-41d4-a716-446655440003",
    "mrp": 249,
    "totalStock": 34,
    "trackInventory": true,
    "deliverToAllLocations": true,
    "stockUnit": "pcs",
    "stockStatus": "AVAILABLE",
    "averageRating": 4.8,
    "reviewCount": 14,
    "unitGroups": [],
    "pricePerQuantity": [
      { "id": 1, "price": 199, "quantity": 1, "unit": "pcs" }
    ],
    "variantOptions": [
      { "name": "Color", "values": ["Matte Black", "Silver"] }
    ],
    "variants": [
      {
        "id": "990e8400-e29b-41d4-a716-446655440004",
        "productId": "550e8400-e29b-41d4-a716-446655440000",
        "title": "Matte Black",
        "options": { "Color": "Matte Black" },
        "sku": "WSH-001-BLK",
        "gtin": null,
        "price": 199,
        "stock": 20,
        "imageId": "880e8400-e29b-41d4-a716-446655440003",
        "imageUrl": "https://res.cloudinary.com/.../headphones.jpg",
        "sortOrder": 0
      }
    ],
    "seo": {
      "title": "Wireless Studio Headphones",
      "description": "Neutral studio sound signature.",
      "keywords": ["headphones", "audio"]
    },
    "categories": [
      {
        "id": "660e8400-e29b-41d4-a716-446655440001",
        "storeId": "770e8400-e29b-41d4-a716-446655440002",
        "name": "Electronics",
        "createdAt": "2026-01-10T08:00:00.000Z",
        "updatedAt": "2026-01-10T08:00:00.000Z"
      }
    ],
    "collections": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440011",
        "name": "Featured Audio",
        "slug": "featured-audio",
        "thumbnailUrl": "https://cdn.example.com/gallery_images/audio.jpg"
      }
    ],
    "images": [
      {
        "id": "aa0e8400-e29b-41d4-a716-446655440005",
        "priority": 1,
        "imageId": "880e8400-e29b-41d4-a716-446655440003",
        "url": "https://res.cloudinary.com/.../headphones.jpg",
        "name": "headphones.jpg"
      }
    ],
    "shippingProfiles": [
      {
        "id": "bb0e8400-e29b-41d4-a716-446655440006",
        "name": "Standard Shipping",
        "isDefault": true,
        "isActive": true
      }
    ],
    "createdAt": "2026-01-15T10:00:00.000Z",
    "updatedAt": "2026-01-16T12:00:00.000Z"
  },
  "messege": "Product fetched",
  "success": true
}
```

#### `stockStatus` Values

`"AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK"`

#### Common Errors

- `404 Not Found` — Product does not exist or belongs to a different store.

---

## Section: categories

### List Categories

- **Endpoint**: `GET /api/v1/inventory/categories`
- **Scope**: `category:read` (or `admin`)
- **When to use**: Header navigation menus, homepage category showcase, category filter bars.
- **What it does**: Returns all categories belonging to the store.

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": [
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "storeId": "770e8400-e29b-41d4-a716-446655440002",
      "name": "Electronics",
      "createdAt": "2026-01-10T08:00:00.000Z",
      "updatedAt": "2026-01-10T08:00:00.000Z"
    }
  ],
  "messege": "Categories fetched",
  "success": true
}
```

> **Note**: Categories currently do not include `slug`, `description`, `imageUrl`, or `productCount`. Use **Collections** (`/api/v1/inventory/collections`) for storefront navigation, featured showcases, and collection landing pages.

---

## Section: collections

### 1. List Collections

- **Endpoint**: `GET /api/v1/inventory/collections`
- **Scope**: `collection:read` (or `admin`)
- **When to use**: Storefront navigation menus, homepage curated collection grids, and collection directories.
- **What it does**: Returns a paginated list of collections belonging to the store, including `slug`, `description`, `thumbnailUrl`, and `productCount`.

#### Query Parameters

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | number (int >= 1) | `1` | 1-based page number |
| `limit` | number (int 1..100) | `20` | Items per page |
| `query` | string | `""` | Case-insensitive match against `name` or `slug` |
| `sortBy` | `"name" \| "createdAt" \| "updatedAt"` | `"createdAt"` | Sort field |
| `sortOrder` | `"asc" \| "desc"` | `"desc"` | Sort direction |

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "docs": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440011",
        "storeId": "770e8400-e29b-41d4-a716-446655440002",
        "name": "Featured Audio",
        "slug": "featured-audio",
        "description": "Studio headphones and acoustic essentials.",
        "thumbnailImageId": "880e8400-e29b-41d4-a716-446655440003",
        "thumbnailUrl": "https://cdn.example.com/gallery_images/audio.jpg",
        "thumbnailName": "audio.jpg",
        "productCount": 6,
        "createdAt": "2026-01-12T08:00:00.000Z",
        "updatedAt": "2026-01-14T09:30:00.000Z"
      }
    ],
    "totalDocs": 1,
    "limit": 20,
    "page": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPrevPage": false
  },
  "messege": "Collections fetched",
  "success": true
}
```

---

### 2. Get Collection by Slug or ID

- **Endpoint**: `GET /api/v1/inventory/collections/:identifier`
- **Scope**: `collection:read` (or `admin`)
- **When to use**: Collection landing pages (`/collection/[slug]`) to render the collection title, description, cover image, and SEO metadata. Fetch products in the collection separately via `GET /api/v1/inventory/products?collectionId=<id>`.
- **What it does**: Looks up by `id` first when `:identifier` is a valid UUID (falling back to `slug`); otherwise looks up directly by `slug`.

#### Path Parameters

| Param | Type | Description |
| --- | --- | --- |
| `identifier` | string | Collection URL slug or collection UUID |

#### Response (`200 OK`)

`data` is a single collection object matching an item in `GET /api/v1/inventory/collections`.

#### Common Errors

- `404 Not Found` — Collection does not exist or belongs to a different store.

---

## Section: reviews

### Get Product Reviews

- **Endpoint**: `GET /api/v1/inventory/products/:productId/reviews`
- **Scope**: `product:read` (or `admin`)
- **When to use**: Displaying verified customer reviews and rating breakdown histogram on product detail pages.
- **What it does**: Returns a rating `summary` plus paginated verified reviews for the specified product.

#### Path Parameters

| Param | Type | Description |
| --- | --- | --- |
| `productId` | string (UUID) | Valid UUID of the product |

#### Query Parameters

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | number (int >= 1) | `1` | 1-based page number |
| `limit` | number (int 1..100) | `10` | Items per page |
| `rating` | number (int 1..5) | — | Optional filter for exact star rating |
| `sortBy` | `"createdAt" \| "rating"` | `"createdAt"` | Sort field |
| `sortOrder` | `"asc" \| "desc"` | `"desc"` | Sort direction |

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "summary": {
      "averageRating": 4.8,
      "totalReviews": 14,
      "ratingBreakdown": {
        "1": 0,
        "2": 0,
        "3": 1,
        "4": 2,
        "5": 11
      }
    },
    "docs": [
      {
        "id": "cc0e8400-e29b-41d4-a716-446655440007",
        "productId": "550e8400-e29b-41d4-a716-446655440000",
        "customerName": "Marcus H.",
        "rating": 5,
        "title": "Outstanding sound",
        "comment": "Materials feel solid and shipping was fast.",
        "isVerifiedPurchase": true,
        "createdAt": "2026-01-20T14:30:00.000Z"
      }
    ],
    "totalDocs": 14,
    "limit": 10,
    "page": 1,
    "totalPages": 2,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "messege": "Product reviews fetched",
  "success": true
}
```

#### Common Errors

- `400 Bad Request` — Invalid `productId` UUID or invalid query parameter.
- `404 Not Found` — Product not found in this store.

---

## Section: customers

> **Prerequisite**: Store must have `settings.enableExternalCustomerAuth = true`. Otherwise `authenticate` and `authenticate/session` return `403 Forbidden`.

Easeinv handles customer login and signup via a **hosted OTP authentication page** (no direct OTP send/verify external API endpoints). The storefront never handles raw OTP codes directly.

### Recommended BFF Flow

1. Browser clicks Sign In → navigates to your Next.js Route Handler `GET /api/auth/login`.
2. Route Handler calls `GET ${EASEINV_API_URL}/api/v1/customers/authenticate?redirect_url=<store_callback_url>` with `Authorization: Bearer ${STORE_API_KEY}` and `redirect: "manual"`.
3. Route Handler reads the `Location` header from the `302` response and redirects the browser to Easeinv's hosted auth page.
4. Customer enters email & verifies OTP on Easeinv. Easeinv redirects back to `<store_callback_url>?token=cses_...`.
5. Your `GET /api/auth/callback` Route Handler validates `token` via `GET /api/v1/customers/authenticate/session`, stores `token` in an `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookie, and redirects the customer into the storefront.

---

### 1. Initiate Customer Authentication

- **Endpoint**: `GET /api/v1/customers/authenticate`
- **Scope**: `customer:auth` (or `admin`)
- **Feature Flag**: Requires `enableExternalCustomerAuth = true`
- **When to use**: Starting a customer sign-in or sign-up flow.
- **What it does**: Creates a short-lived authentication ticket in Redis and responds with an **HTTP `302` redirect** to Easeinv's hosted OTP login/signup page (`${CLIENT_URL}/customer-auth?ticket=cat_...`). On completion, Easeinv redirects back to `redirect_url` with `?token=cses_...` appended.

#### Query Parameters

| Param | Type | Required | Description |
| --- | --- | --- | --- |
| `redirect_url` | string (HTTP/HTTPS URL) | Yes | Callback URL on your storefront that receives `?token=<cses_...>` |

#### Response

- `302 Found` with `Location: https://easeinv.app/customer-auth?ticket=cat_...` (no JSON body).
- Use `fetch(url, { headers: ..., redirect: "manual" })` on the server to read `res.headers.get("location")`.

#### Common Errors

- `400 Bad Request` — Missing or invalid `redirect_url`.
- `403 Forbidden` — Missing `customer:auth` scope or external customer auth disabled for store.

---

### 2. Verify Customer Session

- **Endpoint**: `GET /api/v1/customers/authenticate/session`
- **Scope**: `customer:auth` (or `admin`)
- **Feature Flag**: Requires `enableExternalCustomerAuth = true`
- **When to use**: Callback token verification, server-side session checks, protecting checkout/orders routes, obtaining `customer.id` for `POST /api/v1/orders`.
- **What it does**: Validates a customer session token stored in Redis and returns the customer DTO and expiry timestamp.

#### Session Token Input (provide either)

- Header: `x-customer-token: <cses_...>` (preferred)
- Query param: `?token=<cses_...>`

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "customer": {
      "id": "dd0e8400-e29b-41d4-a716-446655440008",
      "storeId": "770e8400-e29b-41d4-a716-446655440002",
      "name": "Alex Morgan",
      "phoneNumber": "+15550192834",
      "email": "alex@example.com",
      "address": "742 Evergreen Terrace",
      "totalDue": 0,
      "advance": 0,
      "createdAt": "2026-01-12T09:00:00.000Z",
      "updatedAt": "2026-01-12T09:00:00.000Z",
      "totalInvoices": 2,
      "dueCount": 0
    },
    "expiresAt": "2026-01-22T14:30:00.000Z"
  },
  "messege": "Customer session is valid",
  "success": true
}
```

#### Common Errors

- `401 Unauthorized` — Missing, invalid, or expired session token.
- `403 Forbidden` — Token belongs to a different store, or external customer auth disabled.
- `404 Not Found` — Customer record no longer exists.

---

### 3. Logout Customer Session

- **Endpoint**: `POST /api/v1/customers/authenticate/logout`
- **Scope**: `customer:auth` (or `admin`)
- **When to use**: When a signed-in customer clicks Sign Out.
- **What it does**: Revokes the session token from Redis so it can no longer be used. Always succeeds silently if the token was already absent/expired.

#### Session Token Input (provide either)

- Header: `x-customer-token: <cses_...>` (preferred)
- JSON body: `{ "token": "<cses_...>" }`

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": null,
  "messege": "Customer session revoked successfully",
  "success": true
}
```

#### Common Errors

- `400 Bad Request` — Missing session token.
- `403 Forbidden` — Token belongs to a different store.

---

## Section: shipping

### 1. Check Product Deliverability

- **Endpoint**: `POST /api/v1/orders/check-deliverability`
- **Scope**: `shipping:read` (or `order:read`, `admin`)
- **When to use**: Pincode/address deliverability checker on product detail pages and pre-checkout validation.
- **What it does**: Checks whether a specific product can be delivered to the provided location by matching against its assigned active shipping profiles (or all active store profiles when `deliverToAllLocations` is `true`, or default profile if none assigned).

#### Request Body

At least **one** of `pincode`, `city`, `state`, or `country` is required.

```json
{
  "productId": "550e8400-e29b-41d4-a716-446655440000",
  "pincode": "97477",
  "city": "Springfield",
  "state": "OR",
  "country": "United States",
  "addressLine": "742 Evergreen Terrace"
}
```

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "productId": "550e8400-e29b-41d4-a716-446655440000",
    "available": true,
    "deliverToAllLocations": true,
    "matchedProfileId": "bb0e8400-e29b-41d4-a716-446655440006",
    "matchedProfileName": "Standard Shipping",
    "matchedZoneId": "ee0e8400-e29b-41d4-a716-446655440009",
    "matchedZoneName": "United States",
    "matchedZoneType": "COUNTRY"
  },
  "messege": "Product deliverability checked successfully.",
  "success": true
}
```

`matchedZoneType` values: `"PINCODE" | "CITY" | "STATE" | "COUNTRY" | null`

---

### 2. Calculate Shipping Charge

- **Endpoint**: `POST /api/v1/orders/calculate-shipping`
- **Scope**: `shipping:read` (or `order:read`, `admin`)
- **When to use**: Checkout page shipping fee preview whenever the customer changes their shipping address or cart contents.
- **What it does**: Evaluates matching shipping profile rules (`FLAT` or `PRICE_BASED` by subtotal) for the given address, subtotal, and optional product ID(s). When multiple `productIds` are provided, returns the highest calculated shipping charge among matched profiles.

#### Request Body

```json
{
  "shippingAddress": {
    "addressLine": "742 Evergreen Terrace",
    "city": "Springfield",
    "state": "OR",
    "pincode": "97477",
    "country": "United States"
  },
  "subtotal": 199,
  "productIds": ["550e8400-e29b-41d4-a716-446655440000"]
}
```

- `shippingAddress.addressLine` — required, non-empty string
- `shippingAddress.country` — required, non-empty string
- `shippingAddress.city`, `state`, `pincode` — optional strings (default `""`)
- `subtotal` — required, number `>= 0`
- `productId` — optional single UUID
- `productIds` — optional array of UUIDs (takes precedence over `productId`)

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "shippingAmount": 15,
    "subtotal": 199,
    "matchedProfileId": "bb0e8400-e29b-41d4-a716-446655440006",
    "matchedProfileName": "Standard Shipping",
    "matchedZoneId": "ee0e8400-e29b-41d4-a716-446655440009",
    "matchedZoneName": "United States",
    "matchedZoneType": "COUNTRY",
    "matchedRuleId": "ff0e8400-e29b-41d4-a716-446655440010",
    "matchedRuleType": "FLAT"
  },
  "messege": "Shipping charge calculated successfully.",
  "success": true
}
```

`matchedRuleType` values: `"FLAT" | "PRICE_BASED" | null`

---

## Section: orders

### 1. Verify Coupon

- **Endpoint**: `POST /api/v1/orders/verify-coupon`
- **Scope**: `coupon:validate` (or `admin`)
- **When to use**: Cart/checkout promo code validation and discount preview before creating an order. Does **not** create an order or increment coupon usage count.
- **What it does**:
  1. Loads products (and variants) for all submitted `items` and calculates authoritative line totals (using variant prices when matched).
  2. Validates coupon existence, active flag, start/end dates, `minOrderValue`, global `usageLimit`, optional per-customer usage limit (when `customerId` is provided), and eligible categories.
  3. Calculates and returns `subtotal`, `applicableSubtotal`, `discountAmount`, `discountedSubtotal`, `applicableProductIds`, and storefront-safe `coupon` details.

> **Security Note**: In your BFF Route Handler (`POST /api/orders/verify-coupon`), attach `customerId` from the verified customer session cookie when signed in — **never** trust a `customerId` sent directly from the browser.

#### Request Body

```json
{
  "couponCode": "SAVE10",
  "customerId": "dd0e8400-e29b-41d4-a716-446655440008",
  "items": [
    {
      "productId": "550e8400-e29b-41d4-a716-446655440000",
      "netQuantity": 2,
      "stockUnit": "pcs",
      "variantId": "990e8400-e29b-41d4-a716-446655440004"
    }
  ]
}
```

- `couponCode` (string, required) — Case-insensitive coupon code.
- `customerId` (UUID, optional) — Provide when a customer is signed in to enforce `perCustomerLimit`. Omit for guest cart previews.
- `items` (array, required, min 1) — Same item shape as `invoiceData.billItems` in `POST /api/v1/orders`.

#### Response (`200 OK`)

```json
{
  "statuscode": 200,
  "data": {
    "valid": true,
    "coupon": {
      "id": "423e4567-e89b-12d3-a456-426614174003",
      "code": "SAVE10",
      "name": "10% Off",
      "description": "Save 10% on eligible items",
      "discountType": "PERCENT",
      "discountValue": 10,
      "maxDiscount": 50,
      "minOrderValue": 100,
      "useAllCategories": true,
      "startsAt": "2026-01-01T00:00:00.000Z",
      "endsAt": "2026-12-31T23:59:59.000Z"
    },
    "subtotal": 398,
    "applicableSubtotal": 398,
    "discountAmount": 39.8,
    "discountedSubtotal": 358.2,
    "applicableProductIds": ["550e8400-e29b-41d4-a716-446655440000"]
  },
  "messege": "Coupon applied successfully.",
  "success": true
}
```

#### Common Errors

- `400 Bad Request` — Invalid, inactive, not-yet-active, or expired coupon; minimum order value not met; usage limit reached; coupon not applicable to submitted items; missing/invalid product or variant.
- `404 Not Found` — Provided `customerId` does not exist in this store.

---

### 2. Create Order

- **Endpoint**: `POST /api/v1/orders`
- **Scope**: `order:create` (or `admin`)
- **When to use**: Submitting a customer's checkout form to create a real order and draft invoice in Easeinv.
- **What it does**:
  1. Verifies the `customerId`, all `productId`s, and selected `variantId`s belong to the store/product.
  2. Optionally validates and applies `couponCode` (checking active dates, min order value, usage limits, per-customer limits, and eligible categories).
  3. Automatically calculates **exact** item totals (using authoritative variant prices when matched), coupon discount, tax (defaulting to store `defaultTaxRate`), and shipping charge. **Rounding is never applied to orders** (`roundupTotal` is always `false`).
  4. Persists a `DRAFTED` invoice (`purpose: "ORDER"`) with variant snapshots and a `PENDING` order with shipping address and initial event log.
  5. Increments coupon usage count if applied.

> **Security Note**: In your BFF Route Handler (`POST /api/orders`), always resolve `customerId` from the verified customer session cookie — **never** trust a `customerId` sent directly from the browser.

> **Payment Note**: External payment APIs are not currently available. Do not mark orders as paid in the UI; display the real status returned by the server (`PENDING`).

#### Request Body

```json
{
  "customerId": "dd0e8400-e29b-41d4-a716-446655440008",
  "shippingAddress": {
    "addressLine": "742 Evergreen Terrace, Suite 4B",
    "city": "Springfield",
    "state": "OR",
    "pincode": "97477",
    "country": "United States"
  },
  "invoiceData": {
    "billItems": [
      {
        "productId": "550e8400-e29b-41d4-a716-446655440000",
        "netQuantity": 2,
        "stockUnit": "pcs",
        "variantId": "990e8400-e29b-41d4-a716-446655440004"
      }
    ],
    "note": "Leave at front door"
  },
  "couponCode": "SAVE10",
  "note": "Leave at front door",
  "extraData": {}
}
```

#### Field Notes

- `customerId` (UUID, required) — Must be an existing customer in the store.
- `invoiceData.billItems` (required, min 1) — Each item requires:
  - `productId` (UUID, required)
  - `netQuantity` (number > 0, required)
  - `stockUnit` (string, optional) — Defaults to the product's `stockUnit`. Must be that unit or a unit from its `unitGroups`; any other returns `400`.
  - `variantId` (UUID, optional) — Required whenever the product has variants. Server validates it belongs to the product, uses the variant's authoritative DB price, and snapshots `variantId`, `variantTitle`, and `variantOptions` onto the order invoice item. Returns `400` if missing for a variant product, invalid, or passed for a non-variant product.
- `invoiceData.invoiceNumber` (string, optional) — Auto-generated if omitted.
- `invoiceData.issueDate` (ISO string/Date, optional) — Defaults to now.
- **Amounts are calculated by the server**: Prices, discounts, tax rate, and paid amount are not accepted, and any that are sent are ignored. Items use the variant price or the matching `pricePerQuantity` tier for the ordered quantity and unit (`mrp` if there are no tiers), discounts come only from `couponCode`, and tax uses the store's default rate. Every new order is unpaid (`paidAmount: 0`).
- **Exact Pricing (No Roundup)**: Order totals are never rounded, even when store roundup is enabled (`roundupTotal` is always `false`).
- `couponCode` (string | null, optional)
- `note` (string, optional)
- `extraData` (record, optional)

#### Response (`201 Created`)

`data` is `OrderResponseDto`:

```json
{
  "statuscode": 201,
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "storeId": "770e8400-e29b-41d4-a716-446655440002",
    "customerId": "dd0e8400-e29b-41d4-a716-446655440008",
    "customer": {
      "id": "dd0e8400-e29b-41d4-a716-446655440008",
      "name": "Alex Morgan",
      "phoneNumber": "+15550192834",
      "address": "742 Evergreen Terrace",
      "email": "alex@example.com"
    },
    "invoiceId": "223e4567-e89b-12d3-a456-426614174001",
    "invoice": {
      "id": "223e4567-e89b-12d3-a456-426614174001",
      "storeId": "770e8400-e29b-41d4-a716-446655440002",
      "customerId": "dd0e8400-e29b-41d4-a716-446655440008",
      "purpose": "ORDER",
      "invoiceNumber": "INV-M1ABC-9XYZ",
      "issueDate": "2026-01-20T15:00:00.000Z",
      "billItems": [
        {
          "id": "323e4567-e89b-12d3-a456-426614174002",
          "productName": "Wireless Studio Headphones",
          "variantId": "990e8400-e29b-41d4-a716-446655440004",
          "variantTitle": "Matte Black",
          "variantOptions": { "Color": "Matte Black" },
          "netQuantity": 2,
          "totalPrice": 358.2,
          "stockUnit": "pcs"
        }
      ],
      "subTotal": 358.2,
      "total": 386.86,
      "discountAmount": 39.8,
      "discountPercent": 10,
      "taxAmount": 28.66,
      "taxRate": 8,
      "dueAmount": 386.86,
      "paidAmount": 0,
      "roundupTotal": false,
      "status": "DRAFTED",
      "paymentStatus": "UNPAID",
      "paymentMethod": null,
      "paymentReference": null,
      "createdAt": "2026-01-20T15:00:00.000Z",
      "updatedAt": "2026-01-20T15:00:00.000Z"
    },
    "couponId": "423e4567-e89b-12d3-a456-426614174003",
    "coupon": {
      "id": "423e4567-e89b-12d3-a456-426614174003",
      "code": "SAVE10",
      "name": "10% Off",
      "discountType": "PERCENT",
      "discountValue": 10
    },
    "address": {
      "id": "523e4567-e89b-12d3-a456-426614174004",
      "orderId": "123e4567-e89b-12d3-a456-426614174000",
      "addressLine": "742 Evergreen Terrace, Suite 4B",
      "city": "Springfield",
      "state": "OR",
      "pincode": "97477",
      "country": "United States",
      "createdAt": "2026-01-20T15:00:00.000Z",
      "updatedAt": "2026-01-20T15:00:00.000Z"
    },
    "status": "PENDING",
    "orderNumber": "INV-M1ABC-7KLM",
    "subtotal": 358.2,
    "taxAmount": 28.66,
    "discountAmount": 39.8,
    "shippingAmount": 15,
    "totalAmount": 401.86,
    "orderDate": "2026-01-20T15:00:00.000Z",
    "extraData": {
      "delivery_reference": "",
      "note": "Leave at front door",
      "rejection_reason": "",
      "shipping_calculation": {}
    },
    "eventLogs": [
      {
        "status": "PENDING",
        "timestamp": "2026-01-20T15:00:00.000Z",
        "note": "Leave at front door"
      }
    ],
    "createdAt": "2026-01-20T15:00:00.000Z",
    "updatedAt": "2026-01-20T15:00:00.000Z"
  },
  "messege": "Order created successfully.",
  "success": true
}
```

#### Order Status Values

`"PENDING" | "PROCESSING" | "DISPATCHED" | "COMPLETED" | "REJECTED"`

---

### 2. List / Search Orders

- **Endpoint**: `GET /api/v1/orders`
- **Scope**: `order:read` (or `admin`), server-side keys only
- **When to use**: Customer order history page (always pass `customerId` from verified session in your BFF layer!).
- **What it does**: Returns a paginated list of order summaries for the store.

#### Query Parameters

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | number (int >= 1) | `1` | 1-based page number |
| `limit` | number (int 1..100) | `10` | Items per page |
| `status` | `OrderStatus` | — | Optional filter by status |
| `customerId` | string (UUID) | — | Filter orders for a specific customer |
| `query` | string | `""` | Search by `orderNumber` or customer `name` |
| `sortBy` | string | `"createdAt"` | Field to sort by |
| `sortOrder` | `"asc" \| "desc"` | `"desc"` | Sort direction |

#### Response (`200 OK`)

`data` is `PaginatedResult<OrderSummaryResponseDto>` (same fields as `OrderResponseDto` minus `invoice`, `coupon`, `couponId`, and `address`).

---

### 3. Get Order by ID

- **Endpoint**: `GET /api/v1/orders/:orderId`
- **Scope**: `order:read` (or `admin`), server-side keys only
- **When to use**: Order confirmation details, order tracking / receipt view.
- **What it does**: Returns the full populated `OrderResponseDto` including `customer`, `invoice`, `coupon`, `address`, `extraData`, and `eventLogs`.

> **Security Note**: In your BFF Route Handler (`GET /api/orders/[orderId]`), verify `order.customerId === verifiedSession.customer.id` before returning the order to the browser.

#### Response (`200 OK`)

Same `OrderResponseDto` structure as `POST /api/v1/orders`.

#### Common Errors

- `404 Not Found` — Order not found in this store.

---

## Section: errors

### Common HTTP Status Codes

| Status | Meaning |
| --- | --- |
| `400 Bad Request` | Validation error (invalid UUID, missing field, expired/invalid coupon, invalid `redirect_url`) |
| `401 Unauthorized` | Missing, invalid, inactive, or expired `STORE_API_KEY` or customer session token |
| `403 Forbidden` | Insufficient API key scope, orders read with a client-side key, store inactive, customer auth disabled, or cross-store session token |
| `404 Not Found` | Product, customer, or order not found in this store |
| `429 Too Many Requests` | OTP rate limit / max attempts exceeded (on hosted auth flow) |
| `500 Internal Server Error` | Unexpected server error |

### Unavailable / Not-Yet-Implemented External APIs

Do **NOT** invent or call endpoints for the following — they do not currently exist in `/api/v1/*`:

- Store settings beyond the details in `GET /api/v1/store`, and any endpoint that changes them
- Product list items do not include `images`, `description`, or `variants` (only `thumbnailUrl` and calculated `price`; call `GET /api/v1/inventory/products/:slug` for full details)
- Category metadata (`slug`, `description`, `imageUrl`, `productCount`) — use Collections instead
- Customer profile update / saved addresses CRUD
- Customer-facing order cancellation
- Contact / customer query submission
- Payment initiation / verification APIs (explicitly deferred)
- Guest checkout customer creation endpoint (customers must sign in via hosted OTP flow)
