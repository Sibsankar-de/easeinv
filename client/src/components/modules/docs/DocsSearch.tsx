"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Fuse, { type Expression } from "fuse.js";
import { FileText, Hash, Terminal } from "lucide-react";
import {
  SelectableInputDropdown,
  SelectableItem,
} from "@/components/ui/selectable-input-dropdown";
import { SearchIcon } from "@/components/ui/search-input";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import type { DocSearchEntry } from "@/constants/docs-nav";

const MAX_RESULTS = 10;
const SNIPPET_RADIUS = 70;

const kindIcon: Record<DocSearchEntry["kind"], ReactNode> = {
  page: <FileText />,
  section: <Hash />,
  endpoint: <Terminal />,
};

function queryTerms(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/** Wraps occurrences of the query terms in <mark>. */
function highlight(text: string, terms: string[]): ReactNode {
  if (!terms.length) return text;
  const pattern = new RegExp(
    `(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "gi",
  );
  return text.split(pattern).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded-sm bg-primary/15 px-0.5 text-foreground">
        {part}
      </mark>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/** A short excerpt of `text` around the first matching term. */
function snippet(text: string, terms: string[]): string {
  if (!text) return "";
  const lower = text.toLowerCase();
  const hit = terms
    .map((t) => lower.indexOf(t))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b)[0];
  if (hit === undefined) {
    return text.length > SNIPPET_RADIUS * 2 ? `${text.slice(0, SNIPPET_RADIUS * 2)}…` : text;
  }
  const start = Math.max(0, hit - SNIPPET_RADIUS);
  const end = Math.min(text.length, hit + SNIPPET_RADIUS);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

/**
 * Documentation search (design.md §4.5): fuzzy search across doc pages, their
 * sections (full text) and API endpoints. Ctrl/⌘ + K focuses the field.
 */
export function DocsSearch({ index }: { index: DocSearchEntry[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const fuse = useMemo(
    () =>
      new Fuse(index, {
        keys: [
          { name: "title", weight: 3 },
          { name: "page", weight: 1.5 },
          { name: "text", weight: 1 },
        ],
        threshold: 0.3,
        ignoreLocation: true,
        includeScore: true,
        minMatchCharLength: 2,
      }),
    [index],
  );

  const results = useMemo(() => {
    const tokens = query.trim().split(/\s+/).filter((t) => t.length >= 2);
    if (tokens.length === 0) return [];
    // Every word must match somewhere (title, page or text); each word is fuzzy,
    // so "expired coupon" finds a section mentioning both words far apart.
    const expression: Expression = {
      $and: tokens.map(
        (t): Expression => ({
          $or: [{ title: t }, { page: t }, { text: t }] as Expression[],
        }),
      ),
    };
    return fuse
      .search(expression)
      .slice(0, MAX_RESULTS)
      .map((r) => r.item);
  }, [fuse, query]);

  const terms = queryTerms(query);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSelect = (entry: DocSearchEntry) => {
    setQuery("");
    inputRef.current?.blur();
    const [targetPath, hash] = entry.href.split("#");
    if (hash && targetPath === pathname) {
      // Same page: native hash navigation scrolls and notifies the sidebar.
      window.location.hash = hash;
      return;
    }
    router.push(entry.href);
  };

  return (
    <SelectableInputDropdown
      items={results}
      value={query}
      onChange={setQuery}
      onSelect={handleSelect}
      getLabel={(e) => e.title}
      emptyMessage="No matching docs"
      inputProps={{
        ref: inputRef,
        placeholder: "Search docs…",
        "aria-label": "Search documentation",
        icon: <SearchIcon />,
        suffix: (
          <KbdGroup className="max-lg:hidden">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        ),
        inputClass: "bg-muted/40",
      }}
    >
      {(items) =>
        items.map((entry, i) => (
          <SelectableItem key={entry.id} item={entry} index={i} className="items-start">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground [&_svg]:size-3.5">
              {kindIcon[entry.kind]}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-muted-foreground">
                {entry.kind === "page" ? entry.group : `${entry.group} › ${entry.page}`}
              </p>
              <p className="truncate text-sm font-medium">{highlight(entry.title, terms)}</p>
              {entry.text && (
                <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {highlight(snippet(entry.text, terms), terms)}
                </p>
              )}
            </div>
          </SelectableItem>
        ))
      }
    </SelectableInputDropdown>
  );
}
