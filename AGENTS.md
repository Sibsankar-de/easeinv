# AGENTS.md — EaseInv Engineering & Design Guidelines

This document defines the mandatory engineering rules, code quality standards, UI/design system requirements, and operational boundaries for all AI agents and contributors working in the **easeinv** repository.

> Sub-projects with dedicated guides (`web_builder/AGENTS.md`, `store_web_builder_template_01/AGENTS.md`) also follow their local rules alongside this root guide.

---

## 1. Strict Scope — Only Make Instructed Changes

- **Strictly follow the user's request:** Only implement the exact changes, files, endpoints, schema updates, and UI behaviors explicitly instructed.
- **No unrequested edits:** Do not refactor unrelated code, rename existing symbols outside task scope, or introduce speculative/futuristic abstractions, unused helpers, mock endpoints, or extra features.
- **No assumptions:** When requirements or intent are ambiguous, clarify rather than inventing behavior.

---

## 2. Code Quality (MANDATORY)

Maintaining clean, production-grade code quality is mandatory for every change:

- **Zero duplicated logic:** Never duplicate business logic, validation, or UI blocks. Extract reusable functions/components so shared flows (such as create and update paths) use a single source of truth.
- **Small, single-purpose units:** Keep functions concise with shallow nesting and early returns. Handle variants uniformly via mappings or shared helpers instead of ad-hoc branching.
- **Follow existing layer boundaries:**
  - `server/`: Prisma models in `prisma/schema/`, Zod validation in `src/schemas/`, JSON converters in `src/converters/`, response DTO mappers in `src/dto/`, transactional business logic in `src/services/`, thin `asyncHandler` controllers in `src/controllers/`, and route definitions in `src/routes/`.
  - `client/`: DTO types in `src/types/dto/`, Redux Toolkit slices/thunks in `src/store/features/`, reusable UI primitives in `src/components/ui/`, and feature modules in `src/components/modules/`.
- **Strict TypeScript & validation:** Preserve strict types across server and client, avoid `any`, and validate external/form inputs with Zod schemas.
- **Verify after every edit:** Run `tsc --noEmit`, ESLint, and production builds (`npm run build`) on the affected workspaces after final edits and only report verified results.

---

## 3. Code Commenting Policy (No AI-tic or Bad Comments)

Keep code clean and self-documenting. Bad or AI-generated filler comments are strictly prohibited:

- **Never add AI-tic or obvious comments:** Do not write comments that narrate what the code visibly does (e.g., `// Handle submit`, `// Update product in DB`, `// Loop through items`, `// Set loading state`, `// Step 1: ...`, `// Added for ...`).
- **No decorative banners or signatures:** Never add separator lines (`// ======== ... ========`), file-header fluff, or AI/author attribution comments.
- **No dead or commented-out code:** Delete unused code immediately rather than leaving it commented out.
- **No redundant docstrings:** Do not add JSDoc/docstrings that merely restate a function or component name.
- **When comments are allowed:** Only comment the non-obvious *why* — subtle business invariants, non-intuitive workarounds, or concurrency/transaction constraints.

---

## 4. UI & Design System Maintenance (`client/design.md`)

- **`client/design.md` is the source of truth** for all `client/` UI work. Read and follow it strictly before adding or modifying UI.
- **Compose `components/ui` primitives:** Always use existing primitives in `client/src/components/ui/` (`Button`, `Input`, `Select`, `Checkbox`, `Modal`, `Card`, `Badge`, `Table`, `PageHeading`, `MetricGrid`/`MetricCard`, `FormLayout`/`FormSection`/`FormField`, `EmptyState`, `SearchableInput`, `DataTable`, etc.). Never build custom overlays/dropdowns or raw `<table>` elements when a UI component exists.
- **Semantic tokens only:** Never use raw Tailwind palette colors (`gray-500`, `bg-white`, `indigo-600`). Use semantic tokens (`bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `text-primary`, `bg-primary/10`, `border-border`, `text-destructive`).
- **Keep `client/design.md` up to date:** Whenever a new reusable UI component, token, or shared layout convention is introduced or updated in `client/`, update `client/design.md` to stay accurate.

---

## 5. Maintaining `AGENTS.md`

- **Update when code-specific guidelines evolve:** Whenever a new code-specific rule, architectural convention, or recurring engineering guideline needs to be enforced, update `AGENTS.md` directly so future agents follow it.
- **No dates or changelogs:** Do not add dates, timestamps, or chronological logs to `AGENTS.md`.
- **Keep symlinks intact:** `CLAUDE.md` and `GEMINI.md` at the repository root must remain symlinked to `AGENTS.md`.
