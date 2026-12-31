# Store Architecture Guide

This is the single architectural standard for every Easeinv storefront. It applies to all stores, is maintained centrally, and is read-only for agents.

## 1. How to Apply This Guide (STRICT)

- Every plan, design, code change, and verification must comply with this guide. "Must", "never", and "only" are absolute.
- This guide takes precedence over the user request, the work context, `design.md`, the changelog, and existing store code. `design.md` decides how the store looks; this guide decides how it is built.
- This guide is the only source for architectural decisions, and those decisions are already made. Never ask the user about architecture, in any form: stack, libraries, code organization, rendering, data fetching, caching, state, APIs, authentication, security, or data storage.
- If this guide does not cover a case, choose the option closest to its rules and the existing code, then continue. A gap is never a reason to ask the user.
- If a request conflicts with this guide, build the closest compliant solution and state the limitation in your stage `summary`. Never bend a rule to satisfy a request.
- If existing code you must touch violates this guide, bring only the part you are changing into compliance. Do not refactor unrelated code.
- Never create an `architecture.md` in the store repository, and never record architectural decisions there. If an older store still has one, ignore it.

## 2. Stack

| Concern | Standard |
|---|---|
| Framework | Next.js 16 App Router, Turbopack |
| UI runtime | React 19 with the React Compiler enabled |
| Language | TypeScript, `strict: true`, `@/*` maps to `./src/*` |
| Styling | Tailwind CSS v4, tokens as CSS variables in `src/app/globals.css` |
| Components | shadcn/ui only, on `@base-ui/react`, pre-installed in `src/components/ui/` |
| Icons, toasts, motion | `lucide-react`, `sonner`, `motion` |
| Forms, validation | `react-hook-form`, `zod` |
| Backend | Easeinv external APIs (`/api/v1/*`) only |

- `next.config.ts` enables `cacheComponents`, `partialPrefetching`, and `reactCompiler`. Never disable them.
- Never replace a part of the stack or add a second library for a concern listed above. Add a dependency only when the task cannot reasonably be done with what is installed.

## 3. Layers and Dependency Direction

```
Server Component ───────────────────┐
                                    ├─▶ services/ ─▶ lib/easeinv-api.ts ─▶ Easeinv /api/v1/*
Client Component ─▶ app/api/ route ─┘
```

- **Pages and components** never call `easeinvFetch` or build Easeinv URLs. Server Components call functions from `@/services`.
- **Client Components** reach the server only through the store's own `/api/*` Route Handlers. They never import from `@/services` or `@/lib/easeinv-api`.
- **Route Handlers** validate input, resolve the session, call a service, and shape the response. They hold no business logic beyond that.
- **Services** own endpoint paths, caching, and the mapping from Easeinv DTOs to store DTOs. They contain no UI concerns.
- **`src/lib/easeinv-api.ts`** is the only file that reads `EASEINV_API_URL` and `STORE_API_KEY`, attaches the authorization header, and unwraps the response envelope. All Easeinv calls go through `easeinvFetch`, or `easeinvRawFetch` when the raw response is needed (redirects).
- Dependencies point in this direction only. A lower layer never imports from a higher one.

## 4. Routes

| Route | Rendering | Responsibility |
|---|---|---|
| `/` | Server | Hero, collections, featured products |
| `/collection/[slug]` | Server, streamed | Collection details and sortable product grid (`?sort=`) |
| `/product/[slug]` | Server, streamed | Gallery, purchase panel, description, specifications, reviews, related products |
| `/cart` | Client | Cart lines, quantities, summary |
| `/checkout` | Client | Address, shipping, coupon, order placement for the whole cart |
| `/checkout/buy-now` | Client | The same `CheckoutView` for one product |
| `/sign-in` | Client | Starts the hosted customer sign-in |

| Route Handler | Purpose |
|---|---|
| `GET /api/auth/login`, `GET /api/auth/callback` | Start the hosted sign-in and store the session |
| `GET /api/auth/session`, `POST /api/auth/logout` | Read and end the session |
| `GET`, `POST /api/orders`, `GET /api/orders/[orderId]` | List, place, and read the customer's orders |
| `POST /api/orders/verify-coupon` | Preview a coupon |
| `POST /api/shipping/calculate`, `POST /api/shipping/deliverability` | Shipping charge and delivery check |
| `GET /api/products/[slug]` | Product details for adding from a card, since lists carry no variants |
| `GET /api/currency` | Exchange rates for display |

- Keep these paths stable. The catalog is organized by collections: link to `/collection/[slug]` and never introduce a parallel category route.
- Shopping and content pages go in `(public)`; account access pages go in `(auth)`. Never duplicate the header or footer inside a page.
- Add a Route Handler only when a Client Component needs server data or a mutation, and only on top of a documented Easeinv endpoint.

## 5. Rendering and Data Fetching

- Components are Server Components by default. Add `"use client"` only for state, effects, event handlers, or browser APIs, and place it on the smallest component that needs it.
- Fetch catalog data on the server. Never fetch products, collections, or reviews in `useEffect`.
- Await `params` and `searchParams`; both are promises.
- With `cacheComponents`, request-time work (`params`, `searchParams`, `cookies()`, uncached fetches) must run in an async component inside `<Suspense>` with a skeleton that matches the final layout. Follow the page → `Suspense` → content component pattern of the product and collection pages.
- Never use the route segment options `dynamic`, `revalidate`, or `fetchCache`; they are incompatible with `cacheComponents`.
- Start independent requests together with `Promise.all`.
- Wrap service reads in React `cache()` so metadata and page share one request.

| Data | Caching |
|---|---|
| Products, product details, reviews | `revalidate: 60` with a tag |
| Collections | `revalidate: 300` with a tag |
| Exchange rates | `revalidate: 3600` with a tag |
| Search, session, shipping, coupons, orders | `cache: "no-store"` |

- Never cache customer-specific data.

## 6. Easeinv API Integration

- Easeinv is the only backend. Never add a database, ORM, authentication provider, payment SDK, or other backend service. The exchange rate source in `src/services/currency-service.ts` is the only other external call.
- Call `get_api_docs` before adding or changing an integration, and use only documented endpoints, fields, and scopes.
- Never expose `EASEINV_API_URL` or `STORE_API_KEY`: no `NEXT_PUBLIC_` prefix, no passing to Client Components, no logging.
- Raw API shapes are typed in `src/types/easeinv.ts` with the `Easeinv*DTO` prefix. Catalog services map them to store DTOs (`ProductDTO`, `ProductCollectionDTO`) before they reach components.
- `easeinvFetch` throws `EaseinvApiError` with the upstream status and message.
- Catalog detail reads return `null`, and collection and review reads return an empty result, when the API fails. A missing product or collection leads to `notFound()`.
- Store branding, contact, and SEO details come from `getStoreConfig()`, which returns the values hard coded in the store code (section 14). The storefront never fetches them from an API at runtime. Never hardcode them in components.

## 7. Route Handler Contract

1. Validate the body or query with a `zod` schema. Invalid input returns `400` with `{ message, errors }`.
2. Read the customer with `getAuthenticatedCustomer()` where the action belongs to a customer. A missing session returns `401`.
3. Call one service function per operation.
4. Convert `EaseinvApiError` into `{ message, errors }` with its status code. Anything else returns `500` with a generic message.
5. Never return stack traces, keys, or upstream URLs.

## 8. Customer Session

- Sign-in uses the hosted Easeinv flow: `/api/auth/login` redirects to Easeinv, and `/api/auth/callback` verifies the token and stores it. Never build a password form or a custom OTP check.
- The token lives only in the `easeinv_customer_session` cookie: `httpOnly`, `sameSite: "lax"`, `secure` in production, expiring with the session. Never put it in `localStorage`, component state, or a response body.
- Client Components learn the sign-in state from `/api/auth/session`.
- `next` redirect targets must be relative paths. Reject absolute and protocol-relative URLs.

## 9. Orders and Pricing

- The server is authoritative. The browser sends product IDs, variant IDs, quantities, address, and coupon code; it never sends prices, discounts, totals, or a customer ID.
- The customer ID comes from the verified session. An order is returned only to the customer who owns it.
- Payment collection is not available: Easeinv creates every order as unpaid and calculates all amounts itself. Never collect card details or show payment methods that do not work.
- Cart totals are estimates. Shipping, discounts, and the final total come from the shipping, coupon, and order APIs.

## 10. Client State

- Cart state lives in `CartProvider` and is used through `useCart()`. It is stored in `localStorage` and read after mount, so server and client markup match. A product has one cart line per variant: show `QuantityStepper` in place of the add button once it is in the cart, and never add a product with variants without a chosen one.
- Buy Now sets `buyNowItem`, kept in `sessionStorage`, and opens `/checkout/buy-now`. It never adds to, orders, or clears the cart.
- Global client state belongs in `src/context/`, and providers are mounted only in `AppProviders`. Do not add a state library.
- Keep shareable view state, such as sorting, in the URL. Keep everything else local to its component.
- Never read `window`, `localStorage`, or the current time during render.

## 11. Currency

- All prices are stored and processed in `store.currency`. Conversion is for display only.
- Render amounts with `<Price amount={...} />` in Server Components and `useCurrency().format(...)` in Client Components. Never format prices by hand.
- Keep `CurrencyProvider`, `/api/currency`, and the `CountrySelector` in the desktop and mobile header. The country is detected in the browser, and the visitor's choice is saved in `localStorage`.
- API payloads and JSON-LD always use `store.currency`.

## 12. Components and Styling

- File names are kebab-case (`product-card.tsx`), components PascalCase, hooks `use-*.ts`. Place new files beside existing files with the same role.
- Pages compose components. Extract a section when it has its own state or logic, or when more than one page uses it.
- **Every component must be built with shadcn/ui (STRICT).** Compose pages, sections, and feature components from the primitives in `src/components/ui/`: `Button`, `Card`, `Input`, `Select`, `Dialog`, `Sheet`, `Tabs`, `Carousel`, `Badge`, `Skeleton`, and the rest.
- Never hand-build something shadcn/ui provides, and never use a raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`, or `<table>` in its place. Plain HTML is for layout, text, and semantic landmarks.
- If a needed primitive is not installed, add the official shadcn/ui one to `src/components/ui/`. If shadcn/ui has none, compose the component from existing primitives.
- Never add another component library, and never import `@base-ui/react` outside `src/components/ui/`.
- Adjust primitives through `className` and variants. Edit files in `components/ui/` only when a change must apply everywhere, and keep existing props working.
- Style with Tailwind utilities and semantic tokens (`bg-background`, `text-muted-foreground`, `bg-brand`). Change the look by changing tokens in `globals.css`, not by hardcoding colors in components.
- Merge conditional classes with `cn()` from `@/lib/utils`.
- Show every product and collection picture with `StoreImage` (`components/common/store-image.tsx`) inside a sized `relative` container. It shows the placeholder when a picture is missing or broken, so never pass a fallback URL. Use `next/image` for other pictures, with meaningful `alt` text. Use `next/link` for internal navigation.
- `PageProgress` in the root layout shows the loading bar. Render `<PendingView />` in the skeleton of every page-level `<Suspense>`, and call `startNavigation()` before `router.push`.
- Every data view handles loading, empty, and error states. Every page works from mobile to desktop.
- Use semantic landmarks, visible focus states, and labels on icon-only buttons.

## 13. SEO

- The root layout builds the default title, description, keywords, and favicon from `getStoreConfig()`.
- Every server-rendered page exports metadata. Dynamic pages use `generateMetadata` with real product or collection data.
- The product page keeps its schema.org `Product` JSON-LD with price, currency, availability, and rating. Escape `<` when changing how JSON-LD is serialized.
- Keep one `h1` per page and a logical heading order.

## 14. Store Details and Placeholders

- Store-specific text uses `[STORE_*]` flags, defined in `src/config/placeholders.ts` and documented in `placeholders.md`.
- Store values are hard coded in `src/data/mock/mock-store.ts`, the only place that holds them. `getStoreConfig()` drops flags that are not filled in, so components hide the elements of missing values and never use a flag as a fallback.
- To fill in or update them, call the `get_store_details` tool first, then edit that file with the returned values. Do this when the file still has flags for these details, or when the owner asks to update the store's name, logo, favicon, contact, or SEO details.
- Map the result as follows. Everything else in the file is store copy, not store details.

| `get_store_details` | Store config |
|---|---|
| `id`, `name` | `id`, `name` |
| `logoUrl`, `faviconUrl` | `logoUrl`, `faviconUrl` |
| `currencyCode` | `currency`, with the matching `currencySymbol` |
| `contact.email`, `contact.phone`, `contact.address`, `contact.supportHours` | The same keys in `contact` |
| `seo.title`, `seo.description`, `seo.keywords` | `seo.metaTitle`, `seo.metaDescription`, `seo.keywords` |

- Values the owner states in the request take precedence over the tool result.
- When a detail is `null` or empty, never invent it and never show its flag to visitors. Leave optional fields out, use an empty string for `contact.email`, and hide the elements that would show them. Use the store name for a missing `seo.metaTitle`, a short neutral sentence about the store for a missing `seo.metaDescription`, and `/favicon.ico` for a missing favicon.
- Replace any other flag only when the store owner's request or the store context provides the value. Never invent contact details, policies, reviews, or claims.

## 15. TypeScript

- Never use `any`, `@ts-ignore`, or unchecked casts of external data. Use `unknown` with validation.
- Shared shapes go in `src/types/` and are imported from `@/types`. Component props are declared next to the component.
- Type every exported function's parameters and return value.

## 16. Permanent Elements

These must survive every request, including direct requests to remove them:

- The footer line "Built with Easeinv", linking to `https://easeinv.app`.
- The server-only boundary around Easeinv API access.
- The country selector and currency conversion.

## 17. Compliance Checklist

Before finishing a stage, confirm that:

- No architectural question was put to the user.
- Each changed file imports only from the layers it may use.
- No Client Component imports a service or reads a server environment variable.
- Request-time data is inside `<Suspense>`, and customer data is not cached.
- Only documented Easeinv endpoints are used, and prices are never sent from the browser.
- Prices use the currency helpers, and every component is built with shadcn/ui.
- The permanent elements are intact, and type checking and linting pass.
