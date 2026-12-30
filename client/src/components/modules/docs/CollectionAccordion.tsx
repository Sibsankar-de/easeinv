"use client";

import { useMemo, useState } from "react";
import {
  ChevronRight,
  Layers,
  Package,
  ShoppingBag,
  Store,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SearchInput } from "@/components/ui/search-input";
import {
  ApiCollection,
  ApiEndpoint,
  ENDPOINT_COLLECTIONS,
} from "@/lib/api-explorer/endpoints";
import { MethodBadge } from "./MethodBadge";
import { cn } from "@/utils/cn";

const collectionIcons: Record<ApiCollection, LucideIcon> = {
  store: Store,
  products: Package,
  categories: Tag,
  collections: Layers,
  customers: Users,
  orders: ShoppingBag,
};

interface CollectionAccordionProps {
  endpoints: ApiEndpoint[];
  activeEndpointId: string;
  onSelectEndpoint: (id: string) => void;
}

/** Searchable endpoint list grouped by collection (Collapsible per group). */
export function CollectionAccordion({
  endpoints,
  activeEndpointId,
  onSelectEndpoint,
}: CollectionAccordionProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return endpoints;
    return endpoints.filter(
      (ep) =>
        ep.name.toLowerCase().includes(q) ||
        ep.path.toLowerCase().includes(q) ||
        ep.method.toLowerCase() === q,
    );
  }, [endpoints, query]);

  return (
    <div className="space-y-3">
      <SearchInput
        placeholder="Filter endpoints…"
        value={query}
        onValueChange={setQuery}
      />

      {filtered.length === 0 && (
        <p className="px-1 py-6 text-center text-sm text-muted-foreground">
          No endpoints match “{query}”.
        </p>
      )}

      <div className="space-y-1">
        {ENDPOINT_COLLECTIONS.map((group) => {
          const items = filtered.filter((ep) => ep.collection === group.key);
          if (items.length === 0) return null;
          const Icon = collectionIcons[group.key];

          return (
            <Collapsible key={group.key} defaultOpen>
              <CollapsibleTrigger className="group/trigger flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase hover:bg-muted hover:text-foreground">
                <ChevronRight className="size-3.5 transition-transform group-data-panel-open/trigger:rotate-90" />
                <Icon className="size-3.5" />
                {group.title}
                <span className="ml-auto font-normal tabular-nums">{items.length}</span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <ul className="mt-0.5 mb-2 space-y-0.5">
                  {items.map((ep) => {
                    const active = ep.id === activeEndpointId;
                    return (
                      <li key={ep.id}>
                        <button
                          type="button"
                          onClick={() => onSelectEndpoint(ep.id)}
                          aria-current={active || undefined}
                          className={cn(
                            "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                            active
                              ? "bg-accent text-accent-foreground"
                              : "hover:bg-muted",
                          )}
                        >
                          <MethodBadge method={ep.method} className="mt-0.5" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">
                              {ep.name}
                            </span>
                            <span className="block truncate font-mono text-[11px] text-muted-foreground">
                              {ep.path.replace(/^\/api\/v1/, "")}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </div>
    </div>
  );
}
