# AGENTS.md — EaseInv Client Engineering & Design Guidelines

This document defines the mandatory engineering rules, code quality standards, UI/design system requirements, and operational boundaries for all AI agents and contributors working in `client/`.

---

## 1. Strict Scope — Only Make Instructed Changes

- **Strictly follow the user's request:** Only implement the exact changes, components, pages, types, and UI behaviors explicitly instructed.
- **No unrequested edits:** Do not refactor unrelated code, rename existing symbols outside task scope, or introduce speculative/futuristic abstractions, unused helpers, mock data, or extra features.
- **No assumptions:** When requirements or intent are ambiguous, clarify rather than inventing behavior.

---

## 2. Code Quality (MANDATORY)

Maintaining clean, production-grade code quality is mandatory for every change:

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
- **No redundant docstrings:** Do not add JSDoc comments that merely restate a component or function name.
- **When comments are allowed:** Only comment the non-obvious *why* — subtle state invariants, accessibility requirements, or non-intuitive workarounds.

---

## 4. UI & Design System Maintenance (`design.md`)

- **`design.md` is the source of truth** for all `client/` UI work. Read and follow `design.md` strictly before adding or modifying UI.
- **Compose `src/components/ui/` primitives:** Always use existing UI primitives (`Button`, `Input`, `Select`, `Checkbox`, `Modal`, `Card`, `Badge`, `Table`, `Tabs`, `PageHeading`, `MetricGrid`/`MetricCard`, `FormLayout`/`FormSection`/`FormField`, `EmptyState`, `SearchableInput`, `DataTable`, etc.). Never build custom overlays/dropdowns or raw `<table>` elements when a UI component exists.
- **Semantic tokens only:** Never use raw Tailwind palette colors (`gray-500`, `bg-white`, `indigo-600`). Use semantic tokens (`bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `text-primary`, `bg-primary/10`, `border-border`, `text-destructive`).
- **Keep `design.md` up to date:** Whenever a new reusable UI component, token, or shared layout convention is introduced or updated in `client/`, update `design.md` to stay accurate.

---

## 5. Maintaining `AGENTS.md`

- **Update when guidelines evolve:** Whenever a new code-specific rule or recurring engineering convention needs to be enforced in `client/`, update `AGENTS.md` directly so future agents follow it.
- **No dates or changelogs:** Do not add dates, timestamps, or chronological logs to `AGENTS.md`.
- **Keep symlinks intact:** `CLAUDE.md` and `GEMINI.md` inside `client/` must remain symlinked to `AGENTS.md`.
