"use client";

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { useCurrency } from "@/context/currency-context";
import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

interface CountrySelectorProps {
  className?: string;
  fullWidth?: boolean;
}

export function CountrySelector({
  className,
  fullWidth = false,
}: CountrySelectorProps) {
  const { country, countries, setCountryCode } = useCurrency();
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "gap-1.5 h-9 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground",
          fullWidth && "w-full justify-between border border-border/70 px-3",
          className
        )}
        aria-label="Select country"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span>{country.flag}</span>
          <span className="truncate font-medium text-foreground">
            {fullWidth ? country.name : country.code}
          </span>
        </span>
        <ChevronsUpDown className="size-3 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-0">
        <Command>
          <CommandInput placeholder="Search country..." />
          <CommandList className="max-h-64">
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup>
              {countries.map((item) => {
                const isSelected = item.code === country.code;
                return (
                  <CommandItem
                    key={item.code}
                    value={`${item.name} ${item.code}`}
                    onSelect={() => {
                      setCountryCode(item.code);
                      setOpen(false);
                    }}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span>{item.flag}</span>
                      <span className="truncate">{item.name}</span>
                    </span>
                    <Check
                      className={cn(
                        "size-3.5 shrink-0",
                        isSelected ? "opacity-100" : "opacity-0"
                      )}
                    />
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
