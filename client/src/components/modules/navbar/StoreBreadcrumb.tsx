"use client";

import { Fragment, type ComponentType } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { storeMenuItems } from "./SideNavMenu";

/**
 * Route trail for nested store pages (design.md §4.2), e.g. Dashboard › Sales.
 * Hidden on top-level pages.
 * Every level that has its own page is a link; the current page is plain text.
 */

/** Store-relative routes that render a page (`:id` = dynamic segment). */
const ROUTES = new Set([
  "dashboard",
  "dashboard/sales",
  "dashboard/billing",
  "dashboard/products",
  "dashboard/customers",
  "dashboard/categories",
  "orders",
  "orders/:id",
  "billing",
  "invoices",
  "customers",
  "customers/:id",
  "reviews",
  "inventory",
  "inventory/collections",
  "inventory/add-product",
  "inventory/product/:id/edit",
  "coupons",
  "coupons/add-coupon",
  "coupons/:id/edit",
  "online-store",
  "online-store/editor",
  "settings",
  "settings/general",
  "settings/invoice",
  "settings/inventory",
  "settings/customers",
  "settings/online-store",
  "settings/shipping",
  "settings/shipping/create",
  "settings/shipping/:id",
  "settings/shipping/:id/edit",
  "settings/security-access",
  "settings/api-integrations",
]);

/** Labels for static segments; a key of `parent/segment` overrides a plain `segment`. */
const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  "dashboard/sales": "Sales",
  "dashboard/billing": "Billing",
  "dashboard/products": "Products",
  "dashboard/customers": "Customers",
  "dashboard/categories": "Categories",
  orders: "Orders",
  billing: "Create Bill",
  invoices: "Invoices",
  customers: "Customers",
  reviews: "Reviews",
  inventory: "Inventory",
  collections: "Collections",
  coupons: "Coupons",
  "online-store": "Online store",
  "online-store/editor": "Editor",
  settings: "Settings",
  general: "General",
  invoice: "Invoice",
  shipping: "Shipping",
  "security-access": "Security & access",
  "api-integrations": "API & Integrations",
  "add-product": "Add product",
  "add-coupon": "Create coupon",
  create: "Create profile",
  edit: "Edit",
  product: "Products",
};

/** Labels for dynamic (id) segments, keyed by their parent segment. */
const ID_LABELS: Record<string, string> = {
  customers: "Customer details",
  orders: "Order details",
  shipping: "Shipping profile",
  coupons: "Coupon",
  product: "Product",
};

type Crumb = { label: string; href?: string; icon?: ComponentType<{ className?: string }> };

const firstLevelIcon = (segment: string) =>
  segment === "settings"
    ? Settings
    : storeMenuItems.find((m) => m.basePath === `/${segment}`)?.icon;

export function buildStoreCrumbs(pathname: string): Crumb[] {
  const match = pathname.match(/^\/stores\/([^/]+)\/?(.*)$/);
  if (!match) return [];
  const [, storeId, rest] = match;
  const segments = rest.split("/").filter(Boolean);

  const crumbs: Crumb[] = [];
  const pattern: string[] = [];

  segments.forEach((segment, i) => {
    const parent = segments[i - 1];
    const isId = !(segment in LABELS) && !!parent && parent in ID_LABELS;
    pattern.push(isId ? ":id" : segment);

    const routeKey = pattern.join("/");
    const href = `/stores/${storeId}/${segments.slice(0, i + 1).join("/")}`;
    const label = isId
      ? ID_LABELS[parent]
      : (LABELS[`${parent}/${segment}`] ?? LABELS[segment] ?? segment.replace(/-/g, " "));

    // Skip pure grouping segments with no page of their own (e.g. inventory/product,
    // coupons/:id) unless they are the last segment.
    const isLast = i === segments.length - 1;
    if (!ROUTES.has(routeKey) && !isLast) return;

    crumbs.push({
      label,
      href: ROUTES.has(routeKey) ? href : undefined,
      icon: i === 0 ? firstLevelIcon(segment) : undefined,
    });
  });

  // "Edit" reads better with its subject when the id level was skipped.
  const last = crumbs[crumbs.length - 1];
  if (last?.label === "Edit") {
    if (pattern[0] === "coupons") last.label = "Edit coupon";
    if (pattern[0] === "inventory") last.label = "Edit product";
  }
  return crumbs;
}

export function StoreBreadcrumb({ className }: { className?: string }) {
  const pathname = usePathname();
  const crumbs = buildStoreCrumbs(pathname ?? "");
  // Top-level pages (e.g. /dashboard) need no trail — the page title says it all.
  if (crumbs.length < 2) return null;

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {crumbs.map((crumb, i) => {
          const isLast = i === crumbs.length - 1;
          const Icon = crumb.icon;
          const content = (
            <>
              {Icon && <Icon className="size-3.5" />}
              {crumb.label}
            </>
          );
          return (
            <Fragment key={`${crumb.label}-${i}`}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {isLast || !crumb.href ? (
                  <BreadcrumbPage className="flex items-center gap-1.5 font-medium">
                    {content}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    className="flex items-center gap-1.5"
                    render={<Link href={crumb.href} />}
                  >
                    {content}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
