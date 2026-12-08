"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAppRouter as useRouter } from "@/hooks/useAppRouter";
import { CornerDownLeft, FileText, Layout } from "lucide-react";
import Fuse from "fuse.js";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { searchIndex, SearchIndexItem } from "@/constants/searchIndex";
import {
  SelectableInputDropdown,
  SelectableItem,
} from "@/components/ui/selectable-input-dropdown";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Badge } from "@/components/ui/badge";
import { SearchIcon } from "@/components/ui/search-input";

export const NavbarSearch = () => {
  const router = useRouter();
  const { storeId, navigate } = useStoreNavigation();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl/⌘ + K focuses the search field.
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

  // Filter index based on whether we are in a store context
  const filteredIndex = useMemo(() => {
    if (storeId) return searchIndex;
    return searchIndex.filter((item) => !item.isStorePage);
  }, [storeId]);

  const fuse = useMemo(() => {
    return new Fuse(filteredIndex, {
      keys: ["title", "description", "keywords", "path"],
      threshold: 0.3,
    });
  }, [filteredIndex]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return fuse
      .search(query)
      .slice(0, 8)
      .map((r) => r.item);
  }, [fuse, query]);

  const handleSelect = (item: SearchIndexItem) => {
    if (item.isStorePage && storeId) {
      navigate(item.path);
    } else if (!item.isStorePage) {
      router.push(item.path);
    }
    setQuery("");
  };

  return (
    <SelectableInputDropdown
      items={results}
      value={query}
      getLabel={(item) => item.title}
      onSelect={handleSelect}
      onChange={setQuery}
      emptyMessage="No matching pages"
      inputProps={{
        ref: inputRef,
        placeholder: "Search pages…",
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
        items.map((item, index) => (
          <SelectableItem key={item.path} item={item} index={index}>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              {item.isStorePage ? <Layout /> : <FileText />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium">{item.title}</p>
                {item.isStorePage && (
                  <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                    Store
                  </Badge>
                )}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {item.description}
              </p>
            </div>
            <CornerDownLeft className="size-3.5 text-muted-foreground opacity-0 in-data-highlighted:opacity-100" />
          </SelectableItem>
        ))
      }
    </SelectableInputDropdown>
  );
};
