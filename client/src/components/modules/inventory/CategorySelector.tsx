"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import api from "@/configs/axios-config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchableInput } from "@/components/ui/searchable-input";
import { SelectableItem } from "@/components/ui/selectable-input-dropdown";
import {
  createCategoryThunk,
  invalidateCategoryPages,
  selectInventoryState,
} from "@/store/features/inventorySlice";
import { AppDispatch } from "@/store/store";
import { CategoryDto } from "@/types/dto/categoryDto";

export const CategorySelector = ({
  value = [],
  onChange,
}: {
  value?: CategoryDto[];
  onChange: (e: CategoryDto[]) => void;
}) => {
  const params = useParams();
  const storeId = params.store_id as string;

  const dispatch = useDispatch<AppDispatch>();
  const { categoryStatus } = useSelector(selectInventoryState);

  const [results, setResults] = useState<CategoryDto[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const fetchMatches = useCallback(
    async (query: string) => {
      if (!storeId) return;
      setIsLoading(true);
      try {
        const searchParams = new URLSearchParams({
          page: "1",
          limit: "20",
          sortBy: "name",
          sortOrder: "asc",
        });
        if (query) searchParams.set("query", query);
        const res = await api.get(
          `/categories/${storeId}?${searchParams.toString()}`,
        );
        setResults(res?.data?.data?.docs || []);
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

  const handleAddCategory = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || value.some((e) => e.name === trimmed)) return;
    dispatch(createCategoryThunk({ storeId, name: trimmed }))
      .unwrap()
      .then((res: CategoryDto) => {
        dispatch(invalidateCategoryPages());
        onChange([...value, res]);
        setInputValue("");
        void fetchMatches("");
      });
  };

  const handleRemoveCategory = (id: string) => {
    onChange(value.filter((cat) => cat.id !== id));
  };

  const unselected = results.filter((c) => !value.some((v) => v.id === c.id));

  return (
    <div>
      <div className="flex w-full items-center gap-2">
        <SearchableInput
          items={unselected}
          value={inputValue}
          placeholder="Search categories..."
          getLabel={(c) => c.name}
          onSearch={fetchMatches}
          onChange={setInputValue}
          onSelect={(item) => {
            if (!value.some((e) => e.id === item.id)) {
              onChange([...value, item]);
              setInputValue("");
            }
          }}
          isLoading={isLoading}
        >
          {(items) =>
            items.map((p, i) => (
              <SelectableItem key={p.id} item={p} index={i}>
                <p className="truncate">{p.name}</p>
              </SelectableItem>
            ))
          }
        </SearchableInput>
        <Button
          size="icon"
          variant="primary"
          tooltip="Create category"
          aria-label="Create category"
          onClick={handleAddCategory}
          disabled={inputValue.trim() === "" || categoryStatus === "loading"}
          loading={categoryStatus === "loading"}
        >
          <Plus />
        </Button>
      </div>

      {value.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {value.map((category) => (
            <li key={category.id}>
              <Badge variant="secondary" className="h-6 gap-1 pr-1 text-xs">
                {category.name}
                <button
                  type="button"
                  aria-label={`Remove ${category.name}`}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-muted-foreground/15 hover:text-foreground"
                  onClick={() => handleRemoveCategory(category.id)}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
