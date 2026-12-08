"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, X } from "lucide-react";
import { CategoryDto } from "@/types/dto/categoryDto";
import { useDispatch, useSelector } from "react-redux";
import {
  createCategoryThunk,
  selectInventoryState,
} from "@/store/features/inventorySlice";
import { useParams } from "next/navigation";
import { LocalSearchableInput } from "@/components/ui/local-searchable-input";
import { SelectableItem } from "@/components/ui/selectable-input-dropdown";
import { SearchRule } from "@/utils/genericSearch";

export const CategorySelector = ({
  value = [],
  onChange,
}: {
  value?: CategoryDto[];
  onChange: (e: CategoryDto[]) => void;
}) => {
  const params = useParams();
  const storeId = params.store_id;

  const dispatch = useDispatch();
  const {
    data: { categoryList },
    categoryStatus,
  } = useSelector(selectInventoryState);

  const [inputValue, setInputValue] = useState<string>("");

  const handleAddCategory = () => {
    if (inputValue.trim() && !value.some((e) => e.name === inputValue.trim())) {
      dispatch(createCategoryThunk({ storeId, name: inputValue }))
        .unwrap()
        .then((res: CategoryDto) => {
          onChange([...value, res]);
          setInputValue("");
        });
    }
  };

  const handleRemoveCategory = (id: string) => {
    onChange(value.filter((cat) => cat.id !== id));
  };

  const searchRule: SearchRule<CategoryDto>[] = [
    { field: "name", priority: 1000, mode: "prefix" },
    { field: "name", priority: 800, mode: "substring" },
  ];

  return (
    <div>
      <div className="flex w-full items-center gap-2">
        <LocalSearchableInput
          items={categoryList}
          rules={searchRule}
          value={inputValue}
          placeholder="Type a category..."
          getLabel={(c) => c.name}
          onSelect={(item) => {
            if (!value.some((e) => e.id === item.id)) {
              onChange([...value, item]);
              setInputValue("");
            }
          }}
          onChange={setInputValue}
        >
          {(p, i) => (
            <SelectableItem key={p.id} item={p} index={i}>
              <p>{p.name}</p>
            </SelectableItem>
          )}
        </LocalSearchableInput>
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
