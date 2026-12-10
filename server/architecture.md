# Architecture Documentation

This document defines the system architecture, layered structure, infrastructure integrations, and core domain flows for the EaseInv `server/` backend.

---

## 1. System Overview & Tech Stack

`server/` is the primary Node.js / TypeScript API and background processing backend for **EaseInv**.

- **Runtime & Language:** Node.js (ESM), TypeScript (`ES2022` / `ESNext`), bundled for production via `tsup` (`src/index.ts` → `dist/index.js`).
- **Web Framework:** Express (`express`) with `helmet`, `cookie-parser`, `cors`, `morgan`, and `multer`.
- **Database & ORM:** PostgreSQL (`pg`) managed with Prisma 7 (`@prisma/client` + `@prisma/adapter-pg`) using a multi-file schema under `prisma/schema/`.
- **Validation & Serialization:** Zod (`zod`) for request validation and typed DTO mappers / JSON converters.
- **Async Messaging:** RabbitMQ (`amqplib`) with retry and dead-letter queue triplets.
- **Search Engine:** Elasticsearch (`@elastic/elasticsearch`) for full-text product and customer search with Prisma fallback.
- **Real-Time Transport:** Socket.IO (`socket.io`) attached to the HTTP server.
- **Email & Scheduling:** Nodemailer + MJML + Handlebars templates, plus `node-cron` scheduled jobs.
- **Media Storage:** Cloudinary (`cloudinary`) for image uploads and gallery assets.

---

## 2. Entry Point & Request Lifecycle

### Server Bootstrap (`src/index.ts`)
1. Wraps the Express application (`src/app.ts`) in a Node `http.Server`.
2. Initializes the Socket.IO server singleton via `initSocketServer(httpServer)`.
3. Connects to PostgreSQL via `connectDB()` (`src/lib/prisma.ts`).
4. Starts HTTP + WebSocket listening on `env.PORT`.
5. Starts background consumers and scheduled tasks:
   - RabbitMQ Email worker (`startWorker`)
   - RabbitMQ Notification worker (`startNotificationWorker`)
   - Elasticsearch connection + indexing worker (`connectElasticsearch` → `startElasticsearchWorker`), gracefully degrading to Prisma search if Elasticsearch is unavailable
   - Cron scheduler (`startCronJobs`)

### Express Pipeline (`src/app.ts`)
1. Security & parsing middleware: `helmet()`, `cookieParser()`, `express.json()`, `express.urlencoded()`, `express.static("public")`, `morgan("dev")`.
2. Unified router (`src/routes/index.ts`) mounting internal and external route trees.
3. Global error handler (`src/middlewares/error.middleware.ts`) serializing `ApiError` and unexpected errors into standard API error payloads.

---

## 3. Layered Source Architecture (`src/`)

Each module follows strict separation across layers:

| Layer | Directory | Responsibility |
| :--- | :--- | :--- |
| **Configuration** | `src/configs/` | Environment loading and validation (`env.ts`) |
| **Constants & Enums** | `src/constants/`, `src/enums/` | Role definitions, API key scopes, limits, unit maps, domain enums |
| **Schemas** | `src/schemas/` | Zod validation schemas for params, query strings, and request bodies |
| **Middlewares** | `src/middlewares/` | Auth verification, store RBAC, API key verification, admin guard, CORS, Multer, error handling |
| **Routes** | `src/routes/` | Express route declarations grouped into internal (`internalRoutes.ts`) and external (`routes/apiKey/*`) surfaces |
| **Controllers** | `src/controllers/` | Thin `asyncHandler` handlers that validate inputs, invoke services, and return `ApiResponse` |
| **Services** | `src/services/` | Transactional business logic, Prisma queries, external integrations, and queue publishers |
| **Converters & DTOs** | `src/converters/`, `src/dto/` | Typed parsers for Prisma `Json` columns and response DTO mappers |
| **Infrastructure Libs** | `src/lib/` | Singleton clients for Prisma (`prisma.ts`), RabbitMQ (`rabbit.ts`), Elasticsearch (`elasticsearch.ts`), Socket.IO (`socket.ts`), and Nodemailer (`mailer.ts`) |
| **Cron Jobs** | `src/cron/` | Scheduled background tasks (`dailyStatCompute.cron.ts`, `storeCleanup.cron.ts`) |
| **Types & Utils** | `src/types/`, `src/utils/` | Express request augmentation, model types, error/response wrappers, pagination, hashing, token generation, invoice math, Winston logger |
| **Scripts** | `scripts/` | Operational maintenance and backfill scripts (e.g. `backfill_invoice_summary.sql`, `backfill_product_slugs.ts`) |

---

## 4. Routing, Authentication & Access Control

Root routing (`src/routes/index.ts`) exposes two distinct API surfaces:

### Internal Application API (`/backend/api/v1`)
Mounted via `src/routes/internalRoutes.ts` with origin-restricted credentialed CORS (`env.CORS_ORIGIN`).
- **Route modules:** `/users`, `/stores`, `/products`, `/categories`, `/coupons`, `/customers`, `/invoices`, `/orders`, `/shipping-profiles`, `/analytics`, `/oauth`, `/search`, `/gallery`, `/api-keys`, `/notifications`, `/webhooks`, `/customer-queries`, `/contact`, `/admin`.
- **Authentication (`verifyAuth`):** Supports Bearer auth tokens (stored in `auth_tokens`) and signed/cookie-based JWT access & refresh tokens (`verifyAccessToken`).
- **Store RBAC (`verifyStoreAccess`):** Requires verified email, verifies the store exists and is not `DELETED` or `SUSPENDED`, verifies membership in `store_users`, and enforces role access (`Owner`, `Manager`, `Employee` role groups in `src/constants/userStoreRoles.ts`).
- **Admin Guard (`verifyAdmin`):** Protects platform administration routes under `/admin`.

### External Storefront / Integration API (`/api/v1`)
Mounted via `src/routes/externalRoutes.ts` with `verifyApiKey` and `externalCorsMiddleware`:
- **Mounted endpoints:** `/inventory` & `/products`, `/customers`, `/invoices`, `/orders` (`src/routes/apiKey/*`).
- **API Key Verification (`verifyApiKey`):** Extracts API key from `Authorization: Bearer <key>` or `x-api-key`, verifies key `ACTIVE` status and expiration, checks store active status, attaches `req.store`, `req.user`, and `req.apiKey`, and enforces endpoint-level scopes (`src/enums/apiKey.enum.ts`).

---

## 5. Data Model Architecture (`prisma/schema/`)

Prisma uses multi-file schema organization connected to PostgreSQL:

- **Identity & Tenancy:** `user.prisma`, `store.prisma`, `storeUser.prisma`, `authToken.prisma`, `refreshToken.prisma`, `verificationToken.prisma`, `apiKey.prisma`.
- **Catalog & Media:**
  - `product.prisma`: `Product` (including optional `shortDescription`, `barcodeType` enum `GTIN | UPC | EAN | BARCODE`, nullable unique-per-store `slug`, `variantOptions` JSON, `seo` JSON, `deliverToAllLocations`, pricing tiers, unit groups, stock status), `ProductVariant` (options map, SKU, GTIN, price, stock, optional image, sort order), `Category`, `ProductCategory`, `ProductImage`.
  - `gallery.prisma`: `GalleryImage` (Cloudinary-backed image metadata linked to products and variants).
- **Sales & Customers:** `customer.prisma`, `customerQuery.prisma`, `coupon.prisma`, `invoice.prisma`, `order.prisma`.
- **Shipping & Fulfillment:**
  - `shipping.prisma`: `ShippingProfile` (store-scoped default/active profiles and fallback rate), `ShippingZone` (`PINCODE`, `CITY`, `STATE`, `COUNTRY`), `ShippingRule` (`FLAT`, `PRICE_BASED`, `WEIGHT_BASED`), and `ShippingProduct` (`shipping_products` join table linking products to specific shipping profiles).
- **Engagement & Analytics:** `notification.prisma`, `webhook.prisma`, `stats.prisma` (pre-aggregated daily invoice, product, and customer statistics).

---

## 6. Infrastructure, Messaging & Background Jobs

Local infrastructure dependencies are defined in `docker-compose.yml` (PostgreSQL 16, RabbitMQ 3 with management plugin, Elasticsearch 8.13).

### RabbitMQ Queue Triplet Pattern (`src/lib/rabbit.ts`)
Every queue declares a durable 3-queue topology using `assertQueueTriplet(base)`:
1. **Main Queue (`<base>`):** Routes rejected (`nack`) messages to the retry queue via DLX.
2. **Retry Queue (`<base>_retry`):** Holds failed messages with a `5000ms` TTL before DLX routes them back to `<base>`.
3. **Dead-Letter Queue (`<base>_dlq`):** Terminal storage after retry exhaustion.

Active queues and consumers:
- **Email (`${RABBITMQ_EMAIL_QUEUE}_v2`):** `emailPublisher.service.ts` processes email jobs with concurrency `5`, rendering MJML + Handlebars templates and sending via Nodemailer.
- **Notifications (`${RABBITMQ_NOTIFICATION_QUEUE}_v1`):** `notificationPublisher.service.ts` processes notification jobs with concurrency `10`, persists notifications to PostgreSQL, pushes real-time events to authenticated Socket.IO user rooms (`emitToUser`), and triggers store webhooks (`triggerWebhooks`).
- **Elasticsearch Sync (`elasticsearch_queue_v1`):** `elasticsearchPublisher.service.ts` and `elasticsearchWorker.service.ts` asynchronously index/delete product and customer documents in Elasticsearch.

### Real-Time WebSockets (`src/lib/socket.ts`)
- Socket.IO authenticates connections via `handshake.auth.token` or access-token cookies verified with `ACCESS_TOKEN_SECRET`.
- Authenticated sockets join user-scoped rooms (`user:<userId>`) for live notification delivery.

### Scheduled Jobs (`src/cron/index.ts`)
- **`dailyStatCompute.cron.ts` (`0 * * * *`):** Recomputes hourly daily aggregate metrics across invoices, products, and customers into stats tables.
- **`storeCleanup.cron.ts` (`0 0 * * 1`):** Weekly purge of soft-deleted stores (`status = DELETED`) whose `deletedAt` is older than 30 days.

---

## 7. Key Domain Design Patterns

### Product Creation, Updates & Variants (`src/services/inventory.service.ts`)
- `createProduct` and `updateProduct` share a single `buildProductSavePayload` helper alongside `syncProductVariants` and `addOrRemoveProductShippingProfiles` inside Prisma transactions.
- `generateUniqueProductSlug` generates URL-safe slugs from `product.name` checked against `(storeId, slug)` uniqueness (appending short random suffixes on collision). Slugs regenerate on update when `name` changes or when an existing record lacks a slug (`scripts/backfill_product_slugs.ts` backfills legacy rows where `slug` is null or empty).

### Product-Aware Shipping & Deliverability (`src/services/shipping.service.ts`)
- `findSuitableShippingProfileForProduct` resolves candidate active profiles for a product:
  - If `deliverToAllLocations` is enabled: prefers explicitly assigned profiles first, then all remaining active store profiles.
  - Else if explicit profiles are assigned via `ShippingProduct`: checks only those assigned profiles.
  - Otherwise falls back to the store's default profile(s).
- Destination zones match from most specific to least specific (`PINCODE` → `CITY` → `STATE` → `COUNTRY`), then match zone rules (`FLAT` or `PRICE_BASED`) → profile general rules → profile `fallbackRate`.
- `checkProductDeliverability` powers `POST /api/v1/orders/check-deliverability` (external API) to report deliverability (`available`) and matched profile/zone details.
- `calculateShippingCharge` evaluates order line items via `findSuitableShippingProfileForProduct` and applies the highest calculated charge across items in an order.
