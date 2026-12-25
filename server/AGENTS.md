# AGENTS.md — EaseInv Server Engineering Guidelines

This document defines the mandatory engineering rules, code quality standards, architectural boundaries, and operational boundaries for all AI agents and contributors working in `server/`. All architectural designs, layer structures, integrations, and domain flows are documented in `architecture.md`.

---

## 1. Strict Scope — Only Make Instructed Changes

- **Strictly follow the user's request:** Only implement the exact changes, endpoints, schema updates, services, and scripts explicitly instructed.
- **No unrequested edits:** Do not refactor unrelated code, rename existing symbols outside task scope, create unrequested Prisma migrations, or introduce speculative/futuristic abstractions, unused helpers, mock endpoints, or extra features.
- **No assumptions:** When requirements or intent are ambiguous, clarify rather than inventing behavior.
- **Understand the codebase before editing (MANDATORY):** Before implementing or modifying anything, read and understand existing patterns, helpers, middlewares, services, utils, and conventions — either from cached internal agent context or by reading the relevant files. Always reuse existing project infrastructure instead of creating duplicate helpers or ad-hoc implementations.

---

## 2. Code Quality (MANDATORY)

Maintaining clean, production-grade code quality is mandatory for every change:

- **Zero unnecessary code or over-fetching:** Never write unused exports, props, state, parameters, return fields, or speculative wrappers. Always use narrow Prisma `select` projections tailored to what each caller actually reads instead of broad `include` blocks that pull unused columns or relations.
- **Zero duplicated logic:** Never duplicate business logic, Prisma queries, payload builders, validation, or error handling. Extract reusable helpers so shared flows (such as create and update paths, or internal and external API handlers) use a single source of truth.
- **Small, single-purpose units:** Keep functions concise with shallow nesting and early returns. Handle variants uniformly via mappings or shared helpers instead of ad-hoc branching.
- **Follow existing `server/` layer boundaries:**
  - Prisma models and enums in `prisma/schema/`
  - Request validation with Zod in `src/schemas/`
  - JSON field parsers in `src/converters/`
  - Typed response mappers in `src/dto/`
  - Transactional business logic in `src/services/`
  - Thin `asyncHandler` controllers in `src/controllers/`
  - Route definitions in `src/routes/`
  - Operational one-off/backfill scripts in `scripts/`
- **Strict TypeScript & validation:** Preserve strict types across schemas, converters, DTOs, services, and scripts, avoid `any`, and validate all external inputs with Zod.
- **Verify after every edit:** Run `npx tsc --noEmit`, ESLint (`npx eslint ...`), and `npm run build` inside `server/` after final edits (and `npm run db:generate` after Prisma schema changes) and only report verified results.

---

## 3. Code Commenting Policy (No AI-tic or Bad Comments)

Keep code clean and self-documenting. Bad or AI-generated filler comments are strictly prohibited:

- **Never add AI-tic or obvious comments:** Do not write comments that narrate what the code visibly does (e.g., `// Validate input`, `// Update product in DB`, `// Loop through items`, `// Step 1: ...`, `// Added for ...`).
- **No decorative banners or signatures:** Never add separator lines (`// ======== ... ========`), file-header fluff, or AI/author attribution comments.
- **No dead or commented-out code:** Delete unused code immediately rather than leaving it commented out.
- **No redundant docstrings:** Do not add JSDoc comments that merely restate a function or module name.
- **When comments are allowed:** Only comment the non-obvious *why* — subtle business invariants, non-intuitive workarounds, or transaction/concurrency constraints.

---

## 4. Architecture Maintenance (`architecture.md`)

- **Separation of concerns:** Keep `AGENTS.md` strictly for rules and engineering guidelines; document system design and component details in `architecture.md`.
- **Keep `architecture.md` up to date (MANDATORY):** Before completing any task that introduces or modifies architectural or structural elements in `server/` (such as new services, infrastructure clients/containers, middlewares, route groups, auth flows, cron jobs, utilities, constants, or database models/relationships), always review and update `architecture.md` to reflect the changes accurately.
- **No dates or changelogs:** Do not add dates, timestamps, or chronological logs to `architecture.md`.

---

## 5. User-Facing Documentation Sync

- **Check docs impact & ask before editing:** Whenever a change affects public APIs, endpoints, parameters, request/response shapes, scopes, status codes, settings, or user-facing flows, check whether the corresponding docs in `client/` (`src/components/doc-markdowns/`, `src/app/(pages)/(public)/(docs)/`, `src/constants/docs-nav.ts`, `src/lib/api-explorer/`) need to be added or updated. Keep dashboard workflows strictly in *User guides* and API endpoints/schemas/scopes strictly in *API reference* (`src/lib/api-explorer/endpoints.ts` / *Developer reference*) — never put API details in user guides. Always ask the user for permission before modifying docs unless they explicitly requested the docs update.
- **Sync `web_builder` external API doc:** Whenever any external API (`/api/v1/*`) endpoint, parameter, request schema, response shape, scope, or status code changes, always check `../web_builder/src/prompt/api-docs.md` and ask the user for permission to update it, then update it once approved.

---

## 6. Maintaining `AGENTS.md`

- **Update when guidelines evolve:** Whenever a new code-specific rule, layer boundary, or recurring engineering convention needs to be enforced in `server/`, update `AGENTS.md` directly so future agents follow it.
- **No dates or changelogs:** Do not add dates, timestamps, or chronological logs to `AGENTS.md`.
- **Keep symlinks intact:** `CLAUDE.md` and `GEMINI.md` inside `server/` must remain symlinked to `AGENTS.md`.
