import { Search } from "lucide-react";
import React from "react";
import { Input, InputType } from "@/components/ui/input";
import { cn } from "@/utils/cn";

/** Search field: `Input` with a leading search icon. */
export const SearchInput = ({ className, ...props }: InputType) => {
  return (
    <Input
      type="search"
      className={cn("w-full", className)}
      icon={<SearchIcon />}
      {...props}
    />
  );
};

export const SearchIcon = () => (
  <Search className="size-4 text-muted-foreground" aria-hidden />
);
