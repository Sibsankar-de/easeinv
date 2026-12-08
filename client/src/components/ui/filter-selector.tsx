"use client";

import { ListFilterPlus } from "lucide-react";
import { SelectType } from "@/types/SelectType";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

/** Icon button that opens a single-choice filter menu (shadcn `DropdownMenu`). */
export const FilterSelector = ({
  value,
  options = [],
  onChange,
  disabled,
}: SelectType) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label="Filter"
            tooltip="Filter"
          />
        }
      >
        <ListFilterPlus className="text-primary" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-fit min-w-40">
        <DropdownMenuRadioGroup
          value={value ?? ""}
          onValueChange={(val) => onChange?.(val as string)}
        >
          {options.map((opt) => (
            <DropdownMenuRadioItem key={opt.key} value={opt.key}>
              {opt.value}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
