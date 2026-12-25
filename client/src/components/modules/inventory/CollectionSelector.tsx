"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import api from "@/configs/axios-config";
import { Badge } from "@/components/ui/badge";
import { SearchableInput } from "@/components/ui/searchable-input";
import { SelectableItem } from "@/components/ui/selectable-input-dropdown";
import { CollectionDto, CollectionRefDto } from "@/types/dto/collectionDto";

interface CollectionSelectorProps {
  storeId: string;
  value?: CollectionRefDto[];
  onChange: (collections: CollectionRefDto[]) => void;
  disabled?: boolean;
}

const toRef = (collection: CollectionDto): CollectionRefDto => ({
  id: collection.id,
  name: collection.name,
  slug: collection.slug,
  thumbnailUrl: collection.thumbnailUrl ?? null,
});

export const CollectionSelector = ({
  storeId,
  value = [],
  onChange,
  disabled = false,
}: CollectionSelectorProps) => {
  const [results, setResults] = useState<CollectionRefDto[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const fetchMatches = useCallback(
    async (query: string) => {
      if (!storeId) return;
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          page: "1",
          limit: "20",
          sortBy: "name",
          sortOrder: "asc",
        });
        if (query) params.set("query", query);
        const res = await api.get(
          `/collections/${storeId}?${params.toString()}`,
        );
        const docs: CollectionDto[] = res?.data?.data?.docs || [];
        setResults(docs.map(toRef));
      } catch {
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    },
    [storeId],
  );

  useEffect(() => {
    void fetchMatches("");
  }, [fetchMatches]);

  const handleSelect = (item: CollectionRefDto) => {
    if (disabled || value.some((c) => c.id === item.id)) return;
    onChange([...value, item]);
    setInputValue("");
  };

  const handleRemove = (id: string) => {
    onChange(value.filter((c) => c.id !== id));
  };

  const unselected = results.filter((c) => !value.some((v) => v.id === c.id));

  return (
    <div className="space-y-3">
      <SearchableInput
        items={unselected}
        value={inputValue}
        placeholder="Search collections..."
        getLabel={(c) => c.name}
        onSearch={fetchMatches}
        onChange={setInputValue}
        onSelect={handleSelect}
        isLoading={isLoading}
        inputProps={{ disabled }}
      >
        {(items) =>
          items.map((item, idx) => (
            <SelectableItem key={item.id} item={item} index={idx}>
              <p className="truncate">{item.name}</p>
            </SelectableItem>
          ))
        }
      </SearchableInput>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((collection) => (
            <li key={collection.id}>
              <Badge variant="secondary" className="h-6 gap-1 pr-1 text-xs">
                {collection.name}
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Remove ${collection.name}`}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-muted-foreground/15 hover:text-foreground"
                  onClick={() => handleRemove(collection.id)}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {storeId && (
        <div>
          <Link
            href={`/stores/${storeId}/inventory/collections`}
            className="inline-block text-xs font-medium text-primary hover:underline"
          >
            Manage collections
          </Link>
        </div>
      )}
    </div>
  );
};
