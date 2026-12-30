import {
  BarChart3,
  BookOpen,
  Boxes,
  Key,
  LayoutList,
  Receipt,
  Rocket,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Terminal,
  Ticket,
  Truck,
  UserCheck,
  Users,
  Coins,
  FilePlus,
  Files,
  FolderTree,
  Gauge,
  Globe,
  Layers,
  MapPin,
  MessageSquareText,
  Package,
  Printer,
  Tag,
  type LucideIcon,
} from "lucide-react";

/** API reference resources (one generated page each). */
export const API_RESOURCES = [
  { key: "store", title: "Store", icon: Store },
  { key: "products", title: "Products", icon: Package },
  { key: "categories", title: "Categories", icon: Tag },
  { key: "collections", title: "Collections", icon: Layers },
  { key: "customers", title: "Customers", icon: Users },
  { key: "orders", title: "Orders", icon: ShoppingBag },
] as const;

/**
 * Single source of truth for the documentation site: sidebar, docs home,
 * breadcrumbs and prev/next navigation (design.md §4.5).
 * `file` is the MDX source used to extract in-page sections for the sidebar.
 */
export interface DocPage {
  title: string;
  href: string;
  description: string;
  icon: LucideIcon;
  /** MDX file in components/doc-markdowns (without extension). */
  file?: string;
  /** In-depth sub-pages (real routes), shown nested in the sidebar. */
  children?: DocPage[];
}

export interface DocGroup {
  title: string;
  pages: DocPage[];
}

export const docsNav: DocGroup[] = [
  {
    title: "Getting started",
    pages: [
      {
        title: "Introduction",
        href: "/docs/introduction",
        description: "What EaseInv is and how the pieces fit together.",
        icon: BookOpen,
        file: "introduction",
      },
      {
        title: "Quick start",
        href: "/docs/quick-start",
        description: "Set up a store and issue your first invoice in minutes.",
        icon: Rocket,
        file: "quick-start",
      },
    ],
  },
  {
    title: "User guides",
    pages: [
      {
        title: "Dashboard & analytics",
        href: "/docs/dashboard",
        description: "Read KPIs and drill into sales, billing and product analytics.",
        icon: BarChart3,
        file: "dashboard",
      },
      {
        title: "Billing & invoices",
        href: "/docs/billing",
        description: "Create bills, save drafts, issue and print invoices.",
        icon: Receipt,
        file: "billing",
        children: [
          {
            title: "Creating a bill",
            href: "/docs/billing/creating-a-bill",
            description: "Customer, items, discounts, payment and shortcuts.",
            icon: FilePlus,
            file: "billing/creating-a-bill",
          },
          {
            title: "Drafts, issuing & printing",
            href: "/docs/billing/drafts-and-printing",
            description: "The invoice lifecycle and print options.",
            icon: Printer,
            file: "billing/drafts-and-printing",
          },
          {
            title: "Managing invoices",
            href: "/docs/billing/managing-invoices",
            description: "Find, filter, update payments and export invoices.",
            icon: Files,
            file: "billing/managing-invoices",
          },
        ],
      },
      {
        title: "Inventory",
        href: "/docs/inventory",
        description:
          "Products, categories, collections, stock tracking and price tiers.",
        icon: Boxes,
        file: "inventory",
        children: [
          {
            title: "Products",
            href: "/docs/inventory/products",
            description: "Create and edit products with the product form.",
            icon: Package,
            file: "inventory/products",
          },
          {
            title: "Pricing & units",
            href: "/docs/inventory/pricing-and-units",
            description: "Buying price, price tiers, margins and unit groups.",
            icon: Coins,
            file: "inventory/pricing-and-units",
          },
          {
            title: "Stock tracking & alerts",
            href: "/docs/inventory/stock-tracking",
            description: "Quantities, stock status and low-stock alerts.",
            icon: Gauge,
            file: "inventory/stock-tracking",
          },
          {
            title: "Categories",
            href: "/docs/inventory/categories",
            description: "Organise products for search, reports and coupons.",
            icon: FolderTree,
            file: "inventory/categories",
          },
          {
            title: "Collections",
            href: "/docs/inventory/collections",
            description:
              "Group products into curated collections with images for your storefront.",
            icon: Layers,
            file: "inventory/collections",
          },
        ],
      },
      {
        title: "Customers",
        href: "/docs/customers",
        description: "Customer directory, dues and purchase history.",
        icon: Users,
        file: "customers",
      },
      {
        title: "Ratings & reviews",
        href: "/docs/reviews",
        description: "Verified customer feedback, review links and product ratings.",
        icon: Star,
        file: "reviews",
      },
      {
        title: "Orders",
        href: "/docs/orders",
        description: "Order lifecycle, status changes and fulfilment.",
        icon: ShoppingBag,
        file: "orders",
      },
      {
        title: "Coupons & discounts",
        href: "/docs/coupons",
        description: "Percentage and fixed discounts with limits and schedules.",
        icon: Ticket,
        file: "coupons",
      },
      {
        title: "Shipping & delivery",
        href: "/docs/shipping",
        description: "Shipping profiles, zones and rate rules.",
        icon: Truck,
        file: "shipping",
        children: [
          {
            title: "Shipping profiles",
            href: "/docs/shipping/profiles",
            description: "Create, enable and choose a default profile.",
            icon: Layers,
            file: "shipping/profiles",
          },
          {
            title: "Zones & rate rules",
            href: "/docs/shipping/zones-and-rules",
            description: "Where you deliver and what each delivery costs.",
            icon: MapPin,
            file: "shipping/zones-and-rules",
          },
        ],
      },
      {
        title: "Online store",
        href: "/docs/online-store",
        description: "A website for your business, built from your store.",
        icon: Globe,
        file: "online-store",
        children: [
          {
            title: "Setting up",
            href: "/docs/online-store/setup",
            description: "Answer three questions to create your store.",
            icon: Rocket,
            file: "online-store/setup",
          },
          {
            title: "Requesting changes",
            href: "/docs/online-store/editor",
            description: "Send requests, follow progress and answer questions.",
            icon: MessageSquareText,
            file: "online-store/editor",
          },
        ],
      },
      {
        title: "Store settings",
        href: "/docs/settings",
        description: "Store details, invoice branding, units and integrations.",
        icon: Settings,
        file: "settings",
      },
      {
        title: "Access control",
        href: "/docs/access-control",
        description: "Invite team members and manage roles.",
        icon: ShieldCheck,
        file: "access-control",
      },
    ],
  },
  {
    title: "Developer reference",
    pages: [
      {
        title: "Authentication",
        href: "/docs/authentication",
        description: "API keys, scopes and request headers.",
        icon: Key,
        file: "authentication",
      },
      {
        title: "Customer auth",
        href: "/docs/customer-auth",
        description: "OTP-based customer login, signup and session tokens.",
        icon: UserCheck,
        file: "customer-auth",
      },
      {
        title: "API reference",
        href: "/docs/api-reference",
        description: "Endpoints, request bodies and response shapes.",
        icon: LayoutList,
        file: "api-reference",
        children: API_RESOURCES.map((r) => ({
          title: r.title,
          href: `/docs/api-reference/${r.key}`,
          description: `${r.title} endpoints, parameters and scopes.`,
          icon: r.icon,
        })),
      },
      {
        title: "API explorer",
        href: "/docs/api",
        description: "Send real requests from your browser.",
        icon: Terminal,
      },
    ],
  },
];

export type FlatDocPage = DocPage & {
  group: string;
  /** Set for sub-pages. */
  parent?: { title: string; href: string };
};

/** Every page in reading order: parent, then its sub-pages. */
export const allDocPages: FlatDocPage[] = docsNav.flatMap((g) =>
  g.pages.flatMap((p) => [
    { ...p, group: g.title },
    ...(p.children ?? []).map((c) => ({
      ...c,
      group: g.title,
      parent: { title: p.title, href: p.href },
    })),
  ]),
);

/** Sub-pages of a page (for overview cards). */
export function childPagesOf(href: string): DocPage[] {
  return allDocPages.find((p) => p.href === href)?.children ?? [];
}

/** One searchable unit of the docs (built at build time from the MDX). */
export interface DocSearchEntry {
  /** Unique id, e.g. "/docs/inventory#stock-tracking". */
  id: string;
  kind: "page" | "section" | "endpoint";
  /** Result title, e.g. section heading or endpoint name. */
  title: string;
  /** Owning page title, e.g. "Inventory". */
  page: string;
  group: string;
  href: string;
  /** Plain text used for matching and snippets. */
  text: string;
}
