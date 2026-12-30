# AGENTS.md — EaseInv Client Engineering & Design Guidelines

This document defines the mandatory engineering rules, code quality standards, UI/design system requirements, and operational boundaries for all AI agents and contributors working in `client/`.

---

## 1. Strict Scope — Only Make Instructed Changes

- **Strictly follow the user's request:** Only implement the exact changes, components, pages, types, and UI behaviors explicitly instructed.
- **No unrequested edits:** Do not refactor unrelated code, rename existing symbols outside task scope, or introduce speculative/futuristic abstractions, unused helpers, mock data, or extra features.
- **No assumptions:** When requirements or intent are ambiguous, clarify rather than inventing behavior.
- **Understand the codebase before editing (MANDATORY):** Before implementing or modifying anything, read and understand existing patterns, helpers, clients, thunks, hooks, and conventions — either from cached internal agent context or by reading the relevant files. Always reuse existing project infrastructure (e.g., `@/configs/axios-config`, `requestHandler`, `createApiThunk`, shared UI primitives, and utils) instead of creating duplicate clients or ad-hoc implementations.

---

## 2. Code Quality (MANDATORY)

Maintaining clean, production-grade code quality is mandatory for every change:

- **Zero unnecessary code:** Never write unused exports, types, props, Redux state, actions, parameters, or speculative helpers/wrappers that no caller uses. Keep every implementation minimal and directly tied to current requirements.
- **Zero duplicated logic:** Never duplicate UI blocks, form flows, validation, or state helpers. Extract reusable components/hooks so shared flows (such as create and update paths) use a single source of truth.
- **Small, single-purpose units:** Keep components and functions concise with shallow nesting and early returns. Handle variants uniformly via mappings or shared helpers instead of ad-hoc branching.
- **Follow existing `client/` layer boundaries:**
  - DTO types in `src/types/dto/`
  - Redux Toolkit slices/thunks in `src/store/features/`
  - Reusable UI primitives in `src/components/ui/`
  - Feature modules in `src/components/modules/`
  - App Router pages/layouts in `src/app/` and documentation markdown in `src/components/doc-markdowns/`
- **Strict TypeScript & validation:** Preserve strict types across components, thunks, and DTOs, avoid `any`, and validate form/external inputs cleanly.
- **Verify after every edit:** Run `npx tsc --noEmit`, ESLint (`npx eslint ...`), and `npm run build` inside `client/` after final edits and only report verified results.

---

## 3. Code Commenting Policy (No AI-tic or Bad Comments)

Keep code clean and self-documenting. Bad or AI-generated filler comments are strictly prohibited:

- **Never add AI-tic or obvious comments:** Do not write comments that narrate what the code visibly does (e.g., `// Handle submit`, `// Set loading state`, `// Loop through items`, `// Step 1: ...`, `// Added for ...`).
- **No decorative banners or signatures:** Never add separator lines (`// ======== ... ========`), file-header fluff, or AI/author attribution comments.
- **No dead or commented-out code:** Delete unused code immediately rather than leaving it commented out.
- **No future-supportive comments:** Never write comments about planned, upcoming, or possible later work (e.g., `// Will be done in future`, `// TODO: support X later`, `// Placeholder for ...`). Comments describe only what the code does today.
- **No redundant docstrings:** Do not add JSDoc comments that merely restate a component or function name.
- **When comments are allowed:** Only comment the non-obvious *why* — subtle state invariants, accessibility requirements, or non-intuitive workarounds.

---

## 4. UI & Design System Maintenance (`design.md`)

- **`design.md` is the source of truth** for all `client/` UI work. Read and follow `design.md` strictly before adding or modifying UI.
- **Compose `src/components/ui/` primitives (MANDATORY):** Always use existing shadcn/ui primitives (`Button`, `Input`, `InputOTP`, `Select`, `Checkbox`, `Modal`, `Card`, `Badge`, `Table`, `Tabs`, `PageHeading`, `MetricGrid`/`MetricCard`, `FormLayout`/`FormSection`/`FormField`, `EmptyState`, `SearchableInput`, `DataTable`, etc.). Never hand-roll custom tabs, OTP inputs, overlays, dropdowns, or raw `<table>` elements. If a required shadcn/ui component is not yet present in `src/components/ui/`, install it via `npx shadcn@latest add <component>` instead of writing a custom implementation.
- **Semantic tokens only:** Never use raw Tailwind palette colors (`gray-500`, `bg-white`, `indigo-600`). Use semantic tokens (`bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `text-primary`, `bg-primary/10`, `border-border`, `text-destructive`).
- **Keep `design.md` up to date:** Whenever a new reusable UI component, token, or shared layout convention is introduced or updated in `client/`, update `design.md` to stay accurate.

---

## 5. Public Documentation Policy

All documentation under `src/components/doc-markdowns/`, `src/app/(pages)/(public)/(docs)/`, `src/constants/docs-nav.ts`, `src/lib/api-explorer/`, and user-facing UI tooltips is strictly **user-facing**:

- **Document only public APIs and workflows:** Never document internal routes (such as `/backend/api/v1/...`), internal service boundaries, or endpoints meant only for EaseInv's own UI.
- **Never expose internal implementation details:** Do not mention internal infrastructure or storage (Redis, PostgreSQL, Prisma, Elasticsearch, RabbitMQ), internal key formats or prefixes, hashing/crypto algorithms, internal token prefixes, internal payload fields, or server environment variable names.
- **Separate User guides from API reference (MANDATORY):** Before updating docs, decide which section each piece belongs to:
  - **User guides** (`src/components/doc-markdowns/*.mdx`, listed under *User guides* in `src/constants/docs-nav.ts`): document dashboard workflows, UI controls, settings, and customer-facing behavior only. **Never** add API endpoints, HTTP methods, scopes, parameters, or request/response schemas inside user guides — link to `/docs/api-reference/<resource>` or `/docs/api` when referencing integration.
  - **API reference & Developer reference** (`src/lib/api-explorer/endpoints.ts`, `/docs/api-reference/[resource]`, and *Developer reference* pages): document all public API endpoints, scopes, parameters, request bodies, and response shapes here.
- **Write from the integrator/user perspective:** Describe what the user calls, what they receive, the public limits/errors they can handle, and recommended security practices.
- **Check docs impact & ask before editing:** After any change that affects user-facing behavior, APIs, settings, scopes, routes, or workflows, check whether docs pages (`src/components/doc-markdowns/`, `src/app/(pages)/(public)/(docs)/`, `src/constants/docs-nav.ts`, `src/lib/api-explorer/`) need to be added or updated. Always ask the user for permission before modifying docs unless they explicitly requested the docs update.

---

## 6. Maintaining `AGENTS.md`

- **Update when guidelines evolve:** Whenever a new code-specific rule or recurring engineering convention needs to be enforced in `client/`, update `AGENTS.md` directly so future agents follow it.
- **No dates or changelogs:** Do not add dates, timestamps, or chronological logs to `AGENTS.md`.
- **Keep symlinks intact:** `CLAUDE.md` and `GEMINI.md` inside `client/` must remain symlinked to `AGENTS.md`.
