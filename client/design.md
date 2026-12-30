# EaseInv UI Design System

The EaseInv client is built on [shadcn/ui](https://ui.shadcn.com/docs) (Base UI primitives,
`base-nova` style, Tailwind CSS v4). This document is the source of truth for how the UI
looks and how UI code is structured. Read it before you add a page or a component.

---

## 1. Principles

1. **One system.** Every surface, control and state comes from the same tokens and the same
   primitives. Two screens that do the same job look the same.
2. **Tokens, not colours.** Feature code never uses Tailwind palette colours (`gray-500`,
   `indigo-600`, `bg-white`, …). It uses semantic tokens (`text-muted-foreground`, `bg-card`,
   `text-primary`, `bg-success/10`). This keeps dark mode and re-theming a one-file change.
3. **Compose, don't fork.** If shadcn has a component, use it. If it doesn't, build it from
   shadcn components in `components/ui` — never from raw `div`s with hand-written
   focus, hover and overlay logic.
4. **Keep the flow.** The page flow (routes, steps, actions) is the product. Restyling never
   moves an action to a different place or changes what a screen does.
5. **Quiet by default.** Neutral surfaces, one accent (brand indigo), colour reserved for
   meaning (status, destructive, data).

---

## 2. Architecture & layering

```
src/
├─ app/globals.css            ← design tokens (the ONLY place with raw colour values)
├─ components/
│  ├─ ui/                     ← every reusable UI component, kebab-case files:
│  │                             · shadcn primitives (button.tsx, select.tsx, dialog.tsx …)
│  │                               — some extended with EaseInv features (see §5.1)
│  │                             · app components built from them (data-table.tsx, modal.tsx,
│  │                               searchable-input.tsx, date-range-picker.tsx …)
│  ├─ layout/                 ← page shells & containers (PageContainer, Footer, DocPageLayout …)
│  ├─ modules/<feature>/      ← feature UI; composes components/ui
│  └─ charts/                 ← recharts wrappers using --chart-* tokens
├─ hooks/                     ← React hooks (incl. shadcn `use-mobile`)
└─ utils/                     ← helpers: `cn.ts` (class merger), `date-utils.ts`, `toast.ts` …
```

| Layer | May import | Rules |
| --- | --- | --- |
| `components/ui` | other `ui`, `utils`, `types` | Generic, no feature logic. One component (family) per kebab-case file. |
| `components/layout` | `ui`, `modules/navbar` | Shells, containers, footers. |
| `components/modules` | `ui`, `layout`, store, hooks | No palette colours, no custom overlays/portals, no raw `<table>` for data. |

Adding a primitive: `npx shadcn@latest add <name>` (it lands in `components/ui`; `components.json`
points `utils` at `@/utils/cn`). Before re-adding a primitive that carries EaseInv extensions
(§5.1), diff it first: `npx shadcn@latest add <name> --diff`.

## 3. Design tokens (`src/app/globals.css`)

Tokens follow the shadcn convention: each surface has a `-foreground` pair; values live in
`:root` / `.dark`; `@theme inline` exposes them as Tailwind utilities.

### 3.1 Colour roles

| Token | Utility | Use for |
| --- | --- | --- |
| `background` / `foreground` | `bg-background`, `text-foreground` | App canvas, default text |
| `card` | `bg-card` | Cards, tables, panels, header bar |
| `popover` | `bg-popover` | Menus, popovers, dialogs, toasts |
| `primary` | `bg-primary`, `text-primary` | Brand indigo: main CTA, active nav, links, focus |
| `secondary` | `bg-secondary` | Low-emphasis buttons, chips |
| `muted` / `muted-foreground` | `bg-muted`, `text-muted-foreground` | Subtle fills, table headers, helper text, icons |
| `accent` | `bg-accent text-accent-foreground` | Hover/selected state of menu & nav items (indigo tint) |
| `destructive` | `text-destructive`, `bg-destructive/10` | Delete, errors, overdue / due amounts |
| `success` | `text-success`, `bg-success/10` | Paid, active, completed, positive deltas |
| `warning` | `text-warning`, `bg-warning/10` | Pending, partial, low stock, caution |
| `info` | `text-info`, `bg-info/10` | Informational notes, neutral status |
| `border` / `input` / `ring` | `border`, `border-input`, `ring-ring` | Dividers, control borders, focus rings |
| `chart-1…5` | `var(--chart-n)` | Categorical data series (indigo, emerald, sky, amber, rose) |
| `code` / `code-foreground` / `code-muted` / `code-border` | `bg-code` … | Always-dark code consoles in the docs |
| `sidebar-*` | `bg-sidebar` … | App sidebar only |

**Status tint recipe** (badges, icon chips, inline alerts): `bg-<role>/10 text-<role>` and,
when a border is needed, `border-<role>/20`.

**Adding a colour**: add `--name` and `--name-foreground` to `:root` and `.dark`, map
`--color-name` in `@theme inline`, document it in the table above.

### 3.2 Typography

Font: **Geist Sans** (`font-sans`), **Geist Mono** (`font-mono`) for codes, IDs, amounts in
tables when alignment matters.

| Role | Classes |
| --- | --- |
| Page title (`h1`) | `text-2xl font-semibold tracking-tight` |
| Section / card title | `text-base font-semibold` (`CardTitle`) |
| Body | `text-sm` |
| Helper / description | `text-sm text-muted-foreground` |
| Caption / meta | `text-xs text-muted-foreground` |
| Overline (`SpreadText`) | `text-xs font-semibold uppercase tracking-wider text-muted-foreground` |
| KPI value | `text-2xl font-semibold tabular-nums` |

Numbers that are compared (amounts, quantities) use `tabular-nums`.

### 3.3 Radius, spacing, elevation

* `--radius: 0.625rem`. Controls `rounded-lg`, cards/dialogs `rounded-xl`, badges `rounded-full`.
* Spacing scale: 4px grid. Page gutters `px-4 md:px-6`, vertical rhythm `gap-6` between page
  sections, `gap-4` inside cards, `gap-2` between inline controls.
* **Control height: 36px (`h-9`)** for buttons, inputs, selects, date pickers; `sm` = 32px.
* Elevation: cards are flat (`ring-1 ring-foreground/10`), overlays use `shadow-md/lg`. No
  coloured shadows.

### 3.4 Iconography

`lucide-react` only. Default size `size-4` inside controls, `size-5` in nav, icon chips
`size-9 rounded-lg bg-<role>/10 text-<role>`. Icon-only buttons always have a tooltip or
`aria-label`.

---

## 4. Layout patterns

### 4.1 Store app shell (`stores/[store_id]/layout.tsx`)

```
SidebarProvider
├─ AppSidebar (shadcn Sidebar, collapsible="icon", mobile = Sheet)
│   ├─ SidebarHeader  → logo
│   ├─ SidebarContent → main nav in labelled groups: Store, Sales channels (SidebarMenuButton isActive + tooltip); sections with
│   │                   sub-views (Invoices, Inventory, Coupons, Online store) get a Collapsible
│   │                   SidebarMenuSub, auto-expanded while the section is active.
│   │                   Sub-links may target tabs via `?tab=` (hooks/use-url-tab.ts).
│   └─ SidebarFooter  → Settings (DropdownMenu)
└─ SidebarInset
    ├─ HeaderNavbar   → SidebarTrigger · back/forward · search · page actions · store · bell · profile
    └─ <main>         → page
```

### 4.2 Page anatomy

```tsx
<StorePageContainer>                     // gutters + max width
  <PageHeading                          // title, description, optional back link & actions
    title="Customers"
    description="View and manage all your customers"
    actions={<Button>…</Button>}
  />
  <Toolbar>search · filters · export · primary action</Toolbar>
  <DataTable … />                         // or Cards / forms
</StorePageContainer>
```

* `StorePageContainer` (`components/layout/PageContainer.tsx`) renders the route breadcrumb
  (`StoreBreadcrumb`, shadcn `Breadcrumb`) first on nested pages — e.g. *Dashboard › Sales*;
  top-level pages show no trail. Pages do not add their own "Back to …" links. Each level with its own page is a link; the current page is
  plain text. New routes must be added to `ROUTES`/`LABELS` in `navbar/StoreBreadcrumb.tsx`.
  Opt out with `showBreadcrumb={false}`.
* One `PageHeading` per page, directly under the breadcrumb.
* Primary action sits at the right of the toolbar (and in the header action slot on desktop).
* Forms are split into `Card`s by topic (`CardHeader` → `CardTitle` + `CardDescription`,
  `CardContent`), with a sticky/bottom action row: secondary (`outline`) left of primary.

### 4.4 Resource forms (product, coupon, shipping profile)

Shopify-style two-column layout from `components/ui/form-layout.tsx`, full page width:

```tsx
<FormLayout aside={<>
  <FormSection title="Status" action={<Badge>Active</Badge>}><FormSwitch … /></FormSection>
  <Card>live preview / summary (SummaryRow …)</Card>
  <FormSection title="Organization">…</FormSection>
</>}>
  <FormSection title="Details"><FormField label="Name" required>…</FormField></FormSection>
  <FormSection title="Pricing" description="…" info="tooltip">…</FormSection>
  <FormActions><Button variant="outline">Cancel</Button><Button>Save</Button></FormActions>
</FormLayout>
```

* **Main column** — what the record *is*: details, media, pricing, rules. Most important first.
* **Aside** (sticky ≥ lg, stacks below on mobile) — status, organisation (categories) and a
  **live summary** that reflects unsaved edits (preview, price range, margin, stock health,
  discount sentence…).
* Fields: `FormField` (label, required marker, info tooltip, hint). Toggles: `FormSwitch`.
  Keyword lists: `KeywordInput`.
  Dependent fields appear only when their switch is on (e.g. quantity under "Track quantity").
* Actions: primary save in the header action slot **and** in `FormActions` at the bottom.

### 4.5 Documentation (`/docs`)

* **Navigation** is defined once in `constants/docs-nav.ts` (groups → pages with icon, description
  and MDX `file`). It drives the docs sidebar, the docs home cards, breadcrumbs, prev/next links and
  the sitemap. Adding a page = MDX in `components/doc-markdowns/`, a route `page.mdx`, one nav entry.
* **Sub-options**: `docs/layout.tsx` reads each page's MDX at build time and turns its `##`
  headings into collapsible sidebar sections; MDX `h2`/`h3` get matching ids (`utils/slugify.ts`).
  The API explorer lists its collections instead (`?collection=`).
* **Page chrome**: breadcrumb · article · "On this page" scroll-spy (≥ xl) · prev/next cards.
* **Search** (`DocsSearch`, Ctrl/⌘+K) replaces the app page search inside `/docs`. Its index is
  built at build time in `docs/layout.tsx` — every page, every `##` section with its plain text,
  and every API endpoint. Each query word must match (fuzzy); titles weigh more than body text.
* **Callouts**: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`. Keys: `<kbd>`.
* **API explorer**: endpoint list · request line (method, URL, copy, Send / Ctrl+Enter) ·
  Params / Body / Auth tabs · response console · code snippet (API key masked on screen).
  The selected endpoint lives in the URL (`?endpoint=`).

### 4.6 Online store (`stores/[store_id]/online-store`)

* **Onboarding** (nothing requested yet): a centred column from the top of the page, without page heading, card or step counter. A short
  intro, then one question at a time with a single `MessageBox` and suggestions (`toggle-group`) that write
  into it. The `StorefrontPreview` sketch stays above and follows the answers. They are sent as one first
  request, then the editor opens.
* **Overview** (`/online-store`): one summary card (state, last request, way into the editor),
  a link to the guide, and the stat pages. A stat page is a sub-route; its tile becomes a link and
  it gets a sub-item under *Online store* in the sidebar.
* **Editor** (`/online-store/editor`): full-bleed, without page heading or breadcrumb. Chat and store
  preview share the space through `EditorPanels` (`resizable`): a draggable divider ≥ lg (the
  position is remembered), tabs below.
* **Chat** is composed from the shadcn chat components: `message-scroller` (following, anchoring,
  older pages on scroll up; keep loaders outside `MessageScrollerContent`), `message` + `bubble`
  for text, `marker` for the day label, `attachment` + `popover` for the answers given to a request,
  `trace` for the started steps (tasks fold into their phase once
  it is completed) and the "Worked for …" line, `questionnaire` in place of the message
  box while a run waits for answers, and `input-group` for the message box.
* **State each fact once.** No status badge next to a title or timeline that already says it.

### 4.3 Public / marketing & auth

Same tokens and primitives. Marketing sections may use larger type (`text-4xl+`) and the
primary tint `bg-primary/10` glows, but never palette colours.

---

## 5. Component catalogue

### 5.1 shadcn primitives (`components/ui`)

accordion · alert · alert-dialog · attachment · avatar · badge · breadcrumb · bubble ·
button · button-group · calendar · card · checkbox · collapsible · combobox · command ·
dialog · dropdown-menu · empty · field · hover-card · input · input-group · item · kbd ·
label · marker · message · message-scroller · pagination · popover · progress ·
questionnaire · radio-group · resizable · scroll-area · select · separator · sheet ·
sidebar · skeleton · spinner · switch · table · tabs · textarea · toast · toggle ·
toggle-group · tooltip · trace

**EaseInv extensions merged into primitives** (same file, shadcn API still works):

| File | Extension |
| --- | --- |
| `button.tsx` | variants `primary · danger · dark · none/nav` (aliases), size `md` (36px, default), `loading`, `loadingMessage`, `tooltip` |
| `input.tsx` | `icon`, `suffix`, password toggle, `errorMessage`, `isInvalid`, `inputClass`, `onValueChange(value)` |
| `textarea.tsx` | `onValueChange(value)`, `isInvalid` |
| `label.tsx` | `required` marker, stacked spacing (`mb-2`) |
| `select.tsx` | `options={[{ key, value }]}` → complete field (`onChange(key)`); without `options` it is the shadcn root |
| `tabs.tsx` | `tabs={[…]} activeTab onChange` → underlined section tabs + `TabContent` |
| `pagination.tsx` | `totalPage` / `currentPage` / `onPageChange` → numbered pagination |
| `card.tsx` | `CardHeader title / description / icon / action` shorthand |
| `badge.tsx` | semantic variants `primary · success · warning · danger · info · dark` |
| `separator.tsx` | `text` → labelled divider |
| `checkbox.tsx` | indeterminate (minus) indicator |
| `skeleton.tsx` | presets: `TableSkeleton`, `TableBodySkeleton`, `FormSkeleton`, `StoreCardSkeleton`, `ProfileSkeleton`, `InvoiceDocumentSkeleton` |

### 5.2 App components (`components/ui`, built from primitives)

| File | Built from | Notes |
| --- | --- | --- |
| `search-input.tsx`, `price-input.tsx`, `secondary-input.tsx`, `stock-input.tsx`, `stock-unit-input.tsx`, `currency-selector.tsx` | `input`, `input-group`, `select` | Unit / currency addons. |
| `selectable-input-dropdown.tsx`, `searchable-input.tsx` (remote), `local-searchable-input.tsx` (fuse) | `combobox`, `input-group` | Debounced search, keyboard nav, loading & empty states. |
| `modal.tsx` (`Modal`, `ModalHeader`, `ModalFooter`) | `dialog` | `openState` / `onClose` API. |
| `dropdown-button.tsx`, `export-button.tsx`, `filter-selector.tsx` | `button-group`, `dropdown-menu` | Split button / menus. |
| `primary-box.tsx`, `metric-card.tsx` | `card` | Plain surface / KPI tile. |
| `empty-state.tsx` | `empty` | Icon chip + title + description + action. |
| `dashboard-skeleton.tsx` | `skeleton` | |
| `icon-tooltip.tsx` | `tooltip` | |
| `toggle-button.tsx`, `line-toggle.tsx` | `switch`, `field` | |
| `data-table.tsx` | `table` + **TanStack Table v8** + `pagination` + `select` | Server pagination & sorting. |
| `date-input.tsx`, `date-range-picker.tsx` | `popover` + `calendar` (+ `toggle-group`) | |
| `banner.tsx` | `alert` | |
| `page-heading.tsx` | typography tokens | Title/description/actions. |
| `user-avatar.tsx` | `avatar` | Signed-in user fallback. |
| `loader.tsx` | `spinner` | `Loader`, `SliderLoader`. |
| `markdown.tsx` | `react-markdown` + `remark-gfm` | Compact rendering of untrusted markdown, such as chat replies. No raw HTML or images. |
| `star-rating.tsx` | `lucide-react` `Star` | Read-only rating display and accessible interactive 1–5 star selector using `warning` semantic tokens. |
| `app-logo.tsx`, `text-link.tsx`, `spread-text.tsx`, `footer-link.tsx`, … | — | Small presentational pieces. |

### 5.3 Feedback

| Need | Use |
| --- | --- |
| Transient result of an action | `toast.success / error / warning / info / promise` from `@/utils/toast` (shadcn Toast) |
| Help on hover | `Tooltip` (via `Button tooltip=` or `IconTooltip`) |
| Nothing to show | `EmptyState` (shadcn Empty) |
| Loading content | `Skeleton` shaped like the content; `Spinner` only inside buttons / small inline areas |
| Persistent page notice | `Banner` (shadcn Alert) |
| Irreversible action | `Modal` with destructive primary button |

---

## 6. Interaction & state rules

* **Focus**: never remove outlines; primitives use `focus-visible:ring-3 ring-ring/50`.
  The leading icon/addon of any input turns `text-primary` while the field is focused
  (built into `InputGroupAddon align="inline-start"`; button-style fields use `group/field`).
* **Cursor**: every clickable control (buttons, menu/select/combobox items, tabs, switches,
  checkboxes, radios, sliders, toggles, labels wrapping controls) shows `cursor: pointer`
  (`globals.css` base layer); disabled controls show `not-allowed`.
* **Hover**: neutral items → `hover:bg-muted`; nav/menu items → `bg-accent text-accent-foreground`.
* **Disabled**: `opacity-50` + `pointer-events-none` (built in).
* **Invalid**: `aria-invalid` on the control → destructive border + ring; message below in
  `text-destructive text-xs`.
* **Loading**: buttons show an inline spinner and keep their width; tables show skeleton
  rows; pages show layout skeletons, never a blank screen.
* **Destructive**: `danger` button (tinted), confirmation modal with the item name.
* **Motion**: `tw-animate-css` (`animate-in fade-in zoom-in-95`) for overlays, 100–200ms.

---

## 7. Do / Don't

| ✅ Do | ❌ Don't |
| --- | --- |
| `text-muted-foreground` | `text-gray-500` |
| `bg-card border rounded-xl` / `<Card>` | `bg-white border-gray-200` |
| `text-primary`, `bg-primary/10` | `text-indigo-600`, `bg-indigo-50` |
| `<Badge variant="success">Paid</Badge>` | `<span className="bg-green-100 text-green-700">` |
| `<Modal>` / `<Dialog>` | `createPortal` + `fixed inset-0` |
| `ring-1 ring-foreground/10 rounded-xl bg-card` for surfaces | `border border-gray-200 rounded-2xl bg-white` |

**Allowed exceptions:**
* Identity colours that are *data* (e.g. the deterministic hue of a store avatar in
  `StoreSelector`) may use computed inline colours.
* The sample palettes of the onboarding storefront sketch (`onboardingSteps.ts`) are data and use
  raw colours, applied through CSS variables on `StorefrontPreview` only.
* The **auth brand hero** (left panel of `/auth/*`) keeps its own indigo → purple gradient and
  gradient headline. Don't convert it to tokens.
| `toast.success()` from `@/utils/toast` | `alert()`, ad-hoc banners |
| `<Skeleton className="h-4 w-24" />` | spinners for whole sections |

---

## 8. Migration plan (shadcn adoption) — status

1. ✅ **Foundation** — `shadcn init -b base -p nova` (Base UI, `base-nova` style, neutral base);
   `components.json`; tokens rewritten in `globals.css` (brand indigo + semantic
   `success / warning / info` + `code`); `cn` from `@/utils/cn`.
2. ✅ **One UI folder** — all reusable components live in `components/ui` (kebab-case);
   colliding app components were merged into their shadcn primitive (§5.1).
3. ✅ **Providers** — `TooltipProvider` + shadcn `Toaster` (`app/toastProvider.tsx`);
   `@/utils/toast` re-implemented on the shadcn toast manager with the same
   `toast.success/error/warn/info` API (+ `promise`, `loading`, `dismiss`).
   `react-hot-toast` and `react-tooltip` removed.
4. ✅ **App components rebuilt on shadcn**: Button, Input,
   SearchInput, Label, Textarea, Checkbox, ToggleButton (Switch), LineToggle (Field), Select,
   FilterSelector, Modal, DropdownButton (ButtonGroup + DropdownMenu), Card, PrimaryBox, Badge,
   EmptyState (Empty), Skeleton, Loader (Spinner), IconTooltip, Tabs, Pagination, DataTable
   (Table + TanStack v8), DateInput / DateRangePicker (Popover + Calendar), Banner (Alert),
   MetricCard, Avatar, Price/Stock/Secondary inputs (InputGroup addons), and the searchable
   inputs (Combobox). The hand-rolled `Dropdown` was deleted.
5. ✅ **App shell** — store and docs layouts use shadcn `SidebarProvider` / `Sidebar`
   (`collapsible="icon"`, Sheet on mobile, state persisted in the `sidebar_state` cookie);
   header menus on `DropdownMenu`; notifications on `Sheet` + `Tabs`; Ctrl/⌘+K focuses search.
   `contexts/SidebarContext` and `DocsMobileNav` were removed.
6. ✅ **Token sweep** — ~1,050 palette utilities in feature code replaced by semantic tokens;
   hand-rolled card surfaces normalised to the Card recipe.
7. ✅ **Page pattern** — every store/profile page starts with `PageHeading`.
8. ⏳ **Follow-ups**
   * Dark-mode toggle (tokens for `.dark` are ready; add `next-themes`).
   * Feature screens still compose some layouts by hand (forms, detail views); move them to
     `ui/card` + `ui/field` compositions as they are touched.
   * Marketing pages use larger bespoke layouts; keep them token-only.
   * Consider TanStack Table v9 when adopting the current shadcn data-table guide verbatim.
