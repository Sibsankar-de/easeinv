# Architecture Documentation

This document defines the system architecture, layered structure, infrastructure integrations, and core domain flows for the EaseInv `server/` backend.

---

## 1. System Overview & Tech Stack

`server/` is the primary Node.js / TypeScript API and background processing backend for **EaseInv**.

- **Runtime & Language:** Node.js (ESM), TypeScript (`ES2022` / `ESNext`), bundled for production via `tsup` (`src/index.ts` → `dist/index.js`).
- **Web Framework:** Express (`express`) with `helmet`, `cookie-parser`, `cors`, `morgan`, and `multer`.
- **Database & ORM:** PostgreSQL (`pg`) managed with Prisma 7 (`@prisma/client` + `@prisma/adapter-pg`) using a multi-file schema under `prisma/schema/`.
- **Ephemeral Store & Sessions:** Redis (`ioredis`) for customer auth tickets, OTP challenges, resend cooldowns, and session tokens.
- **Validation & Serialization:** Zod (`zod`) for request validation and typed DTO mappers / JSON converters.
- **Async Messaging:** RabbitMQ (`amqplib`) with retry and dead-letter queue triplets.
- **Search Engine:** Elasticsearch (`@elastic/elasticsearch`) for full-text product and customer search with Prisma fallback.
- **Real-Time Transport:** Socket.IO (`socket.io`) attached to the HTTP server.
- **Email & Scheduling:** Nodemailer + MJML + Handlebars templates, plus `node-cron` scheduled jobs.
- **Media Storage:** S3-compatible object storage (`@aws-sdk/client-s3`) backed by SeaweedFS for image uploads and gallery assets.

---

## 2. Entry Point & Request Lifecycle

### Server Bootstrap (`src/index.ts`)
1. Wraps the Express application (`src/app.ts`) in a Node `http.Server`.
2. Initializes the Socket.IO server singleton via `initSocketServer(httpServer)`.
3. Connects to PostgreSQL via `connectDB()` (`src/lib/prisma.ts`).
4. Starts HTTP + WebSocket listening on `env.PORT`.
5. Starts background consumers, ephemeral store checks, and scheduled tasks:
   - Redis connection & health check (`connectRedis` in `src/lib/redis.ts`), logging a warning if unavailable at startup
   - S3 / SeaweedFS bucket check & creation (`connectS3` in `src/lib/s3.ts`), logging a warning if unavailable at startup
   - RabbitMQ Email worker (`startWorker`)
   - RabbitMQ Notification worker (`startNotificationWorker`)
   - Web builder event consumer (`startWebBuilderEventWorker`), which restarts itself when its channel closes
   - Deployment event consumer (`startDeploymentEventWorker`), with the same restart behavior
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
| **Constants & Enums** | `src/constants/`, `src/enums/` | Role definitions, API key scopes, Redis key builders (`redis.constants.ts`), limits, unit maps, domain enums |
| **Schemas** | `src/schemas/` | Zod validation schemas for params, query strings, and request bodies |
| **Middlewares** | `src/middlewares/` | Auth verification, store RBAC, API key & scope verification, customer auth ticket verification (`customerAuth.middleware.ts`), admin & worker guards (`verifyAdmin.middleware.ts`, `verifyWorker.middleware.ts`), CORS, Multer, error handling |
| **Routes** | `src/routes/` | Express route declarations grouped into `internal/`, `external/`, `admin/`, and `worker/` subfolders mounted via `src/routes/index.ts` |
| **Controllers** | `src/controllers/` | Thin `asyncHandler` handlers grouped into `internal/`, `external/`, `admin/`, and `worker/` subfolders that validate inputs, invoke services, and return `ApiResponse` |
| **Services** | `src/services/` | Transactional business logic, Prisma queries, external integrations, and queue publishers |
| **Converters & DTOs** | `src/converters/`, `src/dto/` | Typed parsers for Prisma `Json` columns and response DTO mappers |
| **Infrastructure Libs** | `src/lib/` | Singleton clients for Prisma (`prisma.ts`), Redis (`redis.ts`), S3 (`s3.ts`), RabbitMQ (`rabbit.ts`), Elasticsearch (`elasticsearch.ts`), Socket.IO (`socket.ts`), and Nodemailer (`mailer.ts`) |
| **Cron Jobs** | `src/cron/` | Scheduled background tasks (`dailyStatCompute.cron.ts`, `storeCleanup.cron.ts`) |
| **Types & Utils** | `src/types/`, `src/utils/` | Express request augmentation, model types, error/response wrappers, pagination, retry helper (`retry.ts`), slug generator (`slug-utils.ts`), hashing (`timingSafeHashEqual`), token & OTP generation (`token-generator.ts`), HTTP URL validation (`url-utils.ts`), invoice math, Winston logger |
| **Scripts** | `scripts/` | Operational maintenance and backfill scripts (e.g. `backfill_invoice_summary.sql`, `backfill_product_slugs.ts`) |

---

## 4. Routing, Authentication & Access Control

Root routing (`src/routes/index.ts`) exposes three distinct API surfaces (internal, worker, external):

### Worker Service API (`/backend/api/v1/worker`)
Mounted via `src/routes/worker/index.ts` for machine-to-machine worker integrations (such as `web_builder`):
- **Authentication (`verifyAuthToken`):** Requires a Bearer auth token stored in `auth_tokens` (cookie fallback is disallowed).
- **Worker Guard (`verifyWorker`):** Restricts access strictly to users with `UserRole.WORKER`.
- **Route modules (`src/routes/worker/`):**
  - `/store` (`src/routes/worker/store.routes.ts`): `GET /:storeId` returns the store details for its online store.
  - `/store-keys` (`src/routes/worker/storeKey.routes.ts`):
    - `POST /:storeId`: Creates a store-wide accessor key (`sk_store_*`) for the requested `environment` (`DEVELOPMENT` or `PRODUCTION`) with `rotationAt` set to `now + env.STORE_KEY_ROTATION_PERIOD` days if none exists for that `(storeId, environment)`, or returns the existing key (`200`) if already present.
    - `GET /:storeId?environment=DEVELOPMENT|PRODUCTION`: Fetches the store's accessor key for that environment (`404` if not created yet).
  - `/jobs` (`src/routes/worker/job.routes.ts`): `POST /:jobId/start` (`retryCount`) marks a job as `RUNNING` when its worker picks it up, on the first attempt and on each retry. It keeps open questions open, and returns `409` for a job that ended or does not exist, which the worker then drops.

### Internal Application API (`/backend/api/v1`)
Mounted via `src/routes/internal/index.ts` with origin-restricted credentialed CORS (`env.CORS_ORIGIN`).
- **Route modules (`src/routes/internal/`):** `/users`, `/stores`, `/products`, `/categories`, `/collections`, `/coupons`, `/customers`, `/invoices`, `/orders`, `/shipping-profiles`, `/reviews`, `/analytics`, `/oauth`, `/search`, `/gallery`, `/api-keys`, `/notifications`, `/webhooks`, `/customer-queries`, `/contact`, `/web-builder`.
- **Admin routes (`src/routes/admin/adminApi.routes.ts`):** Mounted directly at `/backend/api/v1/admin` in `src/routes/index.ts`, sharing `internalCorsMiddleware`.
- **Authentication (`verifyAuth`):** Supports Bearer auth tokens (stored in `auth_tokens`) and signed/cookie-based JWT access & refresh tokens (`verifyAccessToken`). `verifyAuthToken` enforces Bearer `auth_tokens` authentication only.
- **Store RBAC (`verifyStoreAccess`):** Requires verified email, loads and validates the active store via `getActiveStoreById` (`src/services/store.service.ts`), verifies membership in `store_users`, and enforces role access (`Owner`, `Manager`, `Employee` role groups in `src/constants/userStoreRoles.ts`).
- **Public Customer Auth Guard (`verifyCustomerAuthAccess`):** Mounted before `verifyAuth` on `/customers/authenticate/context` and `/customers/authenticate` (`src/routes/internal/customer.routes.ts`). Validates the Redis ticket (`getCustomerAuthTicket`), resolves the store via `getActiveStoreById`, enforces `StoreSettings.enableExternalCustomerAuth` (`assertExternalCustomerAuthEnabled`), and attaches `req.store` and `req.customerAuth`.
- **Admin Guard (`verifyAdmin`):** Protects platform administration routes under `/admin`.

### External Storefront API (`/api/v1`)
Mounted via `src/routes/external/index.ts` with `verifyApiKey` and `externalCorsMiddleware` (strictly storefront-facing endpoints):
- **Mounted endpoints:** `/store` (details of the key's store for its online store: identity, logo, favicon, contact and SEO), `/inventory` (read-only products, search, product reviews, categories, and collections), `/customers` (customer OTP auth, session verification, and logout), `/orders` (deliverability check, shipping calculation, coupon verification/preview, order placement, and order reads) (`src/routes/external/*`).
- **Server-only order reads (`verifyServerOnlyKey`):** `GET /orders` and `GET /orders/:orderId` reject every key with `allowClientRequest`, whatever its scopes, because orders hold customer data. `order:read` cannot be saved on such a key. `/calculate-shipping` and `/check-deliverability` use `shipping:read` and still accept `order:read` for older keys.
- **Response safety (`src/dto/external.dto.ts`):** Product, customer and order responses are mapped with allowlists that leave out costs, margins, profit, stock alerts, staff IDs, customer ratings and payment notes. External controllers must never return an internal DTO of these resources directly. Products can only be sorted by public fields, and `errorMiddleware` hides the message of unexpected errors.
- **API Key & Store Key Verification (`verifyApiKey`):** Extracts key from `Authorization: Bearer <key>` or `x-api-key`. Keys prefixed with `sk_store_` are validated against `store_keys` (one row per `(storeId, environment)` pair for `DEVELOPMENT`/`PRODUCTION`, full external API permissions, `req.user` set to store owner, server-only since `req.apiKey` is unset for CORS). Standard `sk_inv_*` keys are validated against `api_keys` (status `ACTIVE`, expiration, store status, scopes: `shipping:read`, `store:read`, `product:read`, `category:read`, `collection:read`, `customer:auth`, `order:read`, `order:create`, `coupon:validate`, `admin`).
- **External Customer Auth Guard (`verifyExternalCustomerAuthEnabled`):** Enforces `StoreSettings.enableExternalCustomerAuth` alongside `CUSTOMER_AUTH_SCOPES` (`customer:auth`, `admin`) on `/customers/authenticate` and `/customers/authenticate/session` (while `/customers/authenticate/logout` checks `CUSTOMER_AUTH_SCOPES` only so active sessions remain revocable).

---

## 5. Data Model Architecture (`prisma/schema/`)

Prisma uses multi-file schema organization connected to PostgreSQL:

- **Identity & Tenancy:** `user.prisma` (including `UserRole.WORKER`), `store.prisma` (including `StoreSettings.enableExternalCustomerAuth`, the online store settings `onlineStoreFaviconUrl`, `onlineStoreContact` JSON, `onlineStoreSeo` JSON and `autoAnswerQuestions`, and `storeKeys`), `storeUser.prisma`, `authToken.prisma`, `refreshToken.prisma`, `verificationToken.prisma`, `apiKey.prisma`, `storeKey.prisma` (one full-access accessor key per `(storeId, environment)` with `StoreKeyEnvironment` enum `DEVELOPMENT | PRODUCTION` and `rotationAt`).
- **Catalog & Media:**
  - `product.prisma`: `Product` (including optional `shortDescription`, `barcodeType` enum `GTIN | UPC | EAN | BARCODE`, nullable unique-per-store `slug`, `averageRating`, `reviewCount`, `variantOptions` JSON, `seo` JSON, `deliverToAllLocations`, pricing tiers, unit groups, stock status), `ProductVariant` (options map, SKU, GTIN, price, stock, optional image, sort order), `Category`, `ProductCategory`, `Collection` (store-scoped name, unique-per-store `slug`, optional `description`, optional `thumbnailImageId` referencing `GalleryImage`), `ProductCollection`, `ProductImage`.
  - `review.prisma`: `ProductReview` (store/product/customer/order-linked verified customer ratings and comments, unique on `[orderId, productId]`) and `ReviewToken` (SHA-256 hashed single-use review sharing tokens with long expiry and `usedAt` timestamp).
  - `gallery.prisma`: `GalleryImage` (S3-backed image metadata linked to products and variants; `publicId` stores the object key).
- **Sales & Customers:** `customer.prisma` (indexed on `[storeId, email]` for store-scoped OTP lookups; `source` enum `INTERNAL | EXTERNAL` distinguishing dashboard/billing-created customers from external storefront signups), `customerQuery.prisma`, `coupon.prisma`, `invoice.prisma`, `order.prisma`.
- **Shipping & Fulfillment:**
  - `shipping.prisma`: `ShippingProfile` (store-scoped default/active profiles and fallback rate), `ShippingZone` (`PINCODE`, `CITY`, `STATE`, `COUNTRY`), `ShippingRule` (`FLAT`, `PRICE_BASED`, `WEIGHT_BASED`), and `ShippingProduct` (`shipping_products` join table linking products to specific shipping profiles).
- **Jobs:** `job.prisma`: `Job`, one row per unit of work done by another service (see Jobs).
- **Web Builder:** `webBuilder.prisma`: `WebStore` (one per store; `storeKey` is the unique `store_<8 hex characters>` key generated when the row is created and used as the hostname label of the store; deployment checkpoints `isDeployed`, `deployedVersion`, `versionCount`, not written yet, `initializedAt`, and the preview state `previewStatus`, `previewUrl` and `previewJobId`), `WebBuilderSession` (one per store; `activeJobId` is the job lock, `contextLength` the running token total of the chat) and `WebBuilderMessage` (`USER` / `AGENT`; both hold their own text; agent messages also carry the tasks, the token usage summed over the job's LLM calls, and the `jobId`) and `WebBuilderQuestionnaire` (questions and answers of a job). `Store.isWebStoreInitialized` is set once the init job succeeds.
- **Engagement & Analytics:** `notification.prisma`, `webhook.prisma`, `stats.prisma` (pre-aggregated daily invoice, product, and customer statistics).

---

## 6. Infrastructure, Messaging & Background Jobs

Local infrastructure dependencies are defined in `docker-compose.yml` (PostgreSQL 16, RabbitMQ 3 with management plugin, Elasticsearch 8.13, Redis 7, SeaweedFS S3 with `seaweedfs/s3.json`).

### Redis Key Spaces (`src/lib/redis.ts`, `src/constants/redis.constants.ts`)
- `customer_auth:ticket:<ticket>` — Short-lived auth handoff ticket (`cat_*`, TTL `env.CUSTOMER_AUTH_TICKET_EXPIRY`, default 15 min) mapping to `{ storeId, redirectUrl }`.
- `customer_auth:otp:<challengeId>` — Active OTP challenge (`ch_*`, TTL `env.CUSTOMER_AUTH_OTP_EXPIRY`, default 10 min) storing SHA-256 OTP hash, `storeId`, `customerId`, `redirectUrl`, and attempt count.
- `customer_auth:otp_cooldown:<storeId>:<email>` — Per-customer resend throttle (`env.CUSTOMER_AUTH_OTP_RESEND_COOLDOWN`, default 30s).
- `customer_auth:session:<token>` — Authenticated customer session (`cses_*`, TTL `env.CUSTOMER_AUTH_SESSION_EXPIRY`, default 2 days) storing `{ storeId, customerId, email, createdAt, expiresAt }`.

### RabbitMQ Queue Triplet Pattern (`src/lib/rabbit.ts`)
Every queue declares a durable 3-queue topology using `assertQueueTriplet(base)`:
1. **Main Queue (`<base>`):** Routes rejected (`nack`) messages to the retry queue via DLX.
2. **Retry Queue (`<base>_retry`):** Holds failed messages with a `5000ms` TTL before DLX routes them back to `<base>`.
3. **Dead-Letter Queue (`<base>_dlq`):** Terminal storage after retry exhaustion.

Active queues and consumers:
- **Email (`${RABBITMQ_EMAIL_QUEUE}_v2`):** `emailPublisher.service.ts` processes email jobs with concurrency `5`, rendering MJML + Handlebars templates and sending via Nodemailer.
- **Notifications (`${RABBITMQ_NOTIFICATION_QUEUE}_v1`):** `notificationPublisher.service.ts` processes notification jobs with concurrency `10`, persists notifications to PostgreSQL, pushes real-time events to authenticated Socket.IO user rooms (`emitToUser`), and triggers store webhooks (`triggerWebhooks`).
- **Elasticsearch Sync (`${RABBITMQ_ELASTICSEARCH_QUEUE}_v1`):** `elasticsearchPublisher.service.ts` and `elasticsearchWorker.service.ts` asynchronously index/delete product and customer documents in Elasticsearch.

- **Web Builder jobs (`WEB_BUILDER_JOB_QUEUE`) and answers (`WEB_BUILDER_USER_EVENT_QUEUE`):** `webBuilderPublisher.service.ts` publishes on a dedicated confirm channel (`createQueuePublisher`). Queue names and arguments must match `web_builder`.
- **Web Builder events (`WEB_BUILDER_EVENT_QUEUE`):** `webBuilderWorker.service.ts` consumes on its own channel (`createEventConsumer` in `src/lib/eventConsumer.ts`), running jobs in parallel and the events of one job in order. Invalid or repeatedly failing events go to `<queue>_dlq`. Ordering is kept in process memory, so only one server instance may consume this queue.
- **Deployment jobs (`DEPLOYMENT_JOB_QUEUE`) and events (`DEPLOYMENT_EVENT_QUEUE`):** `deploymentPublisher.service.ts` queues jobs for `deployment_service`; `deploymentWorker.service.ts` handles its events strictly one at a time, with the same consumer. Queue names and arguments must match `deployment_service`.

### Real-Time WebSockets (`src/lib/socket.ts`)
- Socket.IO authenticates connections via `handshake.auth.token` or access-token cookies verified with `ACCESS_TOKEN_SECRET`.
- Authenticated sockets join user-scoped rooms (`user:<userId>`) for live notification delivery and `web-builder:messages` and `web-builder:preview` updates.
- `join:store` admits a socket to `store:<storeId>` only if its user is a member of that store.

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

### Order Pricing (`src/services/order.service.ts`)
- Orders are priced only by the server. `orderCreateSchema` has no price, discount, tax rate or paid amount, so any that a caller sends are ignored; those belong to invoicing.
- `calculateOrderBillItem` uses the variant price, or `calculatePrice` (the same tiers and unit groups as billing), and falls back to the MRP. A unit the product is not sold in returns `400`. The buying price is never used as a selling price.
- Discounts come only from the coupon and tax from `StoreSettings.defaultTaxRate`. New orders are unpaid (`paidAmount` 0).

### Jobs (`src/services/job.service.ts`)
- **`Job` (`jobs`):** one row per unit of work done by another service, whatever its type: `type`, `status`, `payload`, `result`, `error`, `stage`, `retryCount`, `maxRetries` and `expiresAt`. The queue message is built from the row, and its consumer picks the worker by `type`.
- **JSON fields:** the shapes of `payload`, `result` and `error` are defined in `job.schema.ts` and written through `job.converter.ts`. `error` is `{ code, message }` (`JobErrorCode`) for every type.
- **Separate from `web_builder`:** the stages, conversations and context needed to resume a job are kept only in the database of `web_builder`.
- **New job types:** add the value to `JobType`, its expiry and retry limit to `JOB_SETTINGS`, and its payload and result schemas.
- **Lifecycle:** `createJob` → `startJob` (called through the worker API) → `finishJob`. Only active jobs can change, so late events cannot reopen a finished one.
- **Expiry:** 24 hours for both web builder types. The worker checks it on every attempt, so it must outlast the 12-hour wait for answers.
- **Stale jobs (`isJobStale`):** a running job without events for 2 hours, a waiting job 1 hour past its question deadline, or a queued job past its expiry.

### Web Builder Jobs (`src/services/webBuilder.service.ts`, `webBuilderEvent.service.ts`)
- **Routes (`/web-builder/:storeId`, manager level and above):** `GET /` (state and the latest 20 messages), `GET /messages?cursor=` (the 20 messages before `cursor`; both return `nextCursor`, null on the oldest page), `POST /init`, `POST /messages`, `POST /jobs/:jobId/answers`, `POST /preview`, `DELETE /preview`.
- **Data:** `WebBuilderMessage` holds what the user sees: the text, the agent's tasks and token usage, and the `jobId`. Status and stage come from the `Job`. When a job completes, its `result` gets a copy of the reply, tasks and tokens. Questions and answers are in `WebBuilderQuestionnaire`, one per job. `toWebBuilderMessageDto` joins them for the client.
- **Single active job:** `submitJob` creates the job and claims `WebBuilderSession.activeJobId` with a conditional update in the transaction that stores the user and agent messages; a second prompt gets `409`. The lock is released when the job ends, cannot be published, or is deleted.
- **Init chaining:** a successful `WEB_BUILDER_STORE_INIT` job marks the store initialized and creates a `WEB_BUILDER_STORE_DEVELOP` job with the same prompt. The agent message then points to the new job; the init job keeps its row.
- **Results:** `handleWebBuilderEvent` persists each change, then emits it to managers, admins and owners. Events for finished jobs are ignored. `error_event` is only logged; a failed `end_event` is final. Each `usage_event` (one LLM call) increments the message token counts and the session `contextLength` in one transaction. It is not emitted by itself: each `web-builder:messages` payload and `GET /` carry the current `contextLength`, and each message its `totalTokens`. Tool calls and raw errors are never sent to the client.
- **Questions:** answers are accepted once, while the questionnaire is open, and forwarded to the worker.
- **Stale jobs:** failed on the next read or submission.

### Web Store Preview (`src/services/webStorePreview.service.ts`)
- **Trigger:** a completed `WEB_BUILDER_STORE_DEVELOP` job calls `startWebStorePreview`, which sets the preview to `STARTING` and queues a `WEB_STORE_PREVIEW` job, so the preview is rebuilt from the latest draft. If the job cannot be queued, the preview becomes `FAILED`; the web builder job stays completed.
- **Show and stop:** `POST /preview` starts a preview that is not running and otherwise returns its current state. `DELETE /preview` queues a `WEB_STORE_PREVIEW_STOP` job and marks the preview `STOPPED`; the next completed job starts it again. Both answer `409` before the online store is set up.
- **State:** `WebStore.previewStatus` is `STOPPED`, `STARTING`, `RUNNING` or `FAILED`; `previewUrl` is set only while `RUNNING`. Events of any job other than `previewJobId` are ignored. A `preview_sync_event`, sent when `deployment_service` starts, marks every `RUNNING` preview it does not list as `STOPPED`.
- **Client:** `GET /web-builder/:storeId` returns `preview` (`status`, `url`, `updatedAt`; null before setup), and each change is emitted as `web-builder:preview`. Errors are only logged.

### Shared Store Verification (`src/services/store.service.ts`)
- `assertStoreActive` throws `403` when a store's status is `DELETED` or `SUSPENDED`.
- `getActiveStoreById` loads a store with `settings`, throws `404` if missing, and validates it with `assertStoreActive` — reused by `verifyStoreAccess`, `verifyCustomerAuthAccess`, and `verifyCustomerOtp`.

### Online Store Details (`src/services/store.service.ts`, `src/dto/store.dto.ts`)
- Contact and SEO are saved through `POST /stores/:storeId/update-settings`; `POST /stores/:storeId/upload-favicon` stores a PNG or ICO favicon.
- `GET /api/v1/store` (`toExternalStoreDto`) is safe to show to shoppers: it returns only values entered for the online store and never the general contact details.
- `GET /backend/api/v1/worker/store/:storeId` (`toWorkerStoreDto`) adds the store ID and fills empty contact fields from the general store details. `web_builder` reads it to update the details hard coded in a store's code.
- `autoAnswerQuestions` is a stored preference that nothing reads yet.

### External Customer OTP Authentication (`src/services/customerAuth.service.ts`)
1. **Auth Ticket & Redirect:** `GET /api/v1/customers/authenticate?redirect_url=...` validates `redirect_url` via `validateHttpUrl` (`src/utils/url-utils.ts`), stores a short-lived Redis ticket (`createCustomerAuthTicket`), and responds with a `302` redirect to the hosted `/customer-auth?ticket=...` page.
2. **OTP Initiation:** `POST /backend/api/v1/customers/authenticate?mode=login|signup` (guarded by `verifyCustomerAuthAccess`) enforces the Redis resend cooldown, creates the customer record on `signup` if `(storeId, email)` does not exist (via `createCustomer`), generates a 6-digit OTP (`generateOtp`), stores its SHA-256 hash in Redis, and sends `customerOtpEmail.mjml` immediately via `deliverOtpEmail` (cleaning up OTP and cooldown keys if delivery fails).
3. **OTP Verification & Session Creation:** `POST /backend/api/v1/customers/authenticate/verify-otp` re-validates the store and `enableExternalCustomerAuth`, enforces `env.CUSTOMER_AUTH_OTP_MAX_ATTEMPTS`, compares hashes in constant time (`timingSafeHashEqual`), consumes the OTP challenge and ticket, creates a 2-day Redis session (`cses_*`), and returns `redirectUrl` with `?token=<sessionToken>`.
4. **Session Verification & Logout:** `GET /api/v1/customers/authenticate/session` and `POST /api/v1/customers/authenticate/logout` validate (`verifyCustomerSession` → `toCustomerDto`) or revoke (`revokeCustomerSession`) the store-scoped Redis session token passed via `x-customer-token`, query, or body.

### Product Ratings, Reviews & Sharing Tokens (`src/services/review.service.ts`)
1. **Token Issuance on Order Completion:** `transitionToComplete` (`src/services/order.service.ts`) calls `createReviewTokenForOrder` when the customer has an email and the order invoice contains product items. A 256-bit random token is generated, its SHA-256 hash is persisted in `review_tokens` with expiry `env.REVIEW_TOKEN_EXPIRY_DAYS` (default `90` days), and the hosted `/review?token=...` link is included in `orderCompletedEmail.mjml`.
2. **Public Submission & Single-Use Expiry:** `GET /backend/api/v1/reviews/submit/context?token=...` validates the token hash, active store status, `usedAt === null`, and `expiresAt`, returning deduplicated order products. `POST /backend/api/v1/reviews/submit` verifies submitted products belong to the order, atomically marks the token used via conditional `updateMany` (preventing concurrent reuse), inserts `ProductReview` rows, recalculates `Product.averageRating` and `Product.reviewCount` inside a transaction, and dispatches an in-app `GENERAL` notification to the store owner via `notifyReviewSubmitted` (no email).
3. **Dashboard & External Reads:** Internal store routes (`/backend/api/v1/reviews/:storeId`, `/summary`, `DELETE /:storeId/:reviewId`) power moderation and analytics (deletion recalculates product aggregates in a transaction). External product endpoints return `averageRating` and `reviewCount` on product DTOs, and `GET /api/v1/inventory/products/:productId/reviews` (under `INVENTORY_READ_SCOPES`) returns rating summary and paginated reviews.
