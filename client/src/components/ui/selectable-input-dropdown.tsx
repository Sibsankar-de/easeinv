"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useRef,
  useState,
} from "react";
import { SearchX } from "lucide-react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { InputType } from "@/components/ui/input";
import { SliderLoader } from "@/components/ui/loader";
import { cn } from "@/utils/cn";

/*
 * Searchable input family (design.md §5.2)
 * ---------------------------------------
 *   SelectableInputDropdown  – base: input + result list. Parent owns filtering.
 *   SearchableInput          – debounced remote search on top of the base.
 *   LocalSearchableInput     – in-memory (fuse) search on top of the base.
 *
 * Built on shadcn `Combobox` (Base UI): keyboard navigation (↑ ↓ Enter Esc),
 * aria-combobox semantics, highlight on hover, portal positioning.
 * Result rows are rendered by the caller with <SelectableItem>.
 */

type Ctx<T> = {
  items: T[];
  handleSelect: (item: T) => void;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SearchWrapperContext = createContext<Ctx<any> | null>(null);

export function useSelectableInputDropdown<T>() {
  const ctx = useContext(SearchWrapperContext);
  if (!ctx) throw new Error("SelectableItem must be used inside SelectableInputDropdown");
  return ctx as Ctx<T>;
}

type Props<T> = {
  items: T[];
  value: string;
  inputProps?: InputType;
  /** Hide the list when there are no results instead of showing "No results". */
  closeOnEmpty?: boolean;
  isLoading?: boolean;
  onChange: (value: string) => void;
  onSelect: (item: T) => void;
  getLabel?: (item: T) => string;
  emptyMessage?: ReactNode;
  children: (items: T[]) => ReactNode;
};

export function SelectableInputDropdown<T>({
  items,
  value,
  inputProps,
  closeOnEmpty = false,
  isLoading = false,
  onChange,
  onSelect,
  getLabel,
  emptyMessage = "No results found",
  children,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  const {
    icon,
    className: inputClassName,
    placeholder,
    // Value changes are driven by the `onChange` prop of this component.
    onChange: _ignoredOnChange, // eslint-disable-line @typescript-eslint/no-unused-vars
    onValueChange: _ignoredOnValueChange, // eslint-disable-line @typescript-eslint/no-unused-vars
    suffix,
    isInvalid,
    errorMessage, // eslint-disable-line @typescript-eslint/no-unused-vars
    inputClass,
    ...restInputProps
  } = inputProps ?? {};

  const hasQuery = value.trim().length > 0;
  const hideBecauseEmpty = closeOnEmpty && !items.length && !isLoading;
  const isOpen = open && hasQuery && !hideBecauseEmpty;

  const handleSelect = (item: T) => {
    setOpen(false);
    onSelect(item);
  };

  return (
    <SearchWrapperContext.Provider value={{ items, handleSelect }}>
      <Combobox<T>
        items={items}
        filter={null}
        value={null}
        inputValue={value}
        open={isOpen}
        autoHighlight
        itemToStringLabel={getLabel}
        onOpenChange={(next) => setOpen(next)}
        onInputValueChange={(next, details) => {
          // Only user typing drives the query. Base UI also emits "input-clear" when
          // the list closes (it syncs the text to the selected value, which is always
          // null here) — forwarding that would wipe the text after picking an item.
          if (details.reason !== "input-change") return;
          onChange(next);
          setOpen(next.trim().length > 0);
        }}
        onValueChange={(item) => {
          if (item != null) handleSelect(item as T);
        }}
      >
        <div ref={anchorRef} className={cn("relative w-full flex-1", inputClassName)}>
          <ComboboxInput
            showTrigger={false}
            placeholder={placeholder ?? "Search…"}
            autoComplete="off"
            aria-invalid={isInvalid || undefined}
            className={cn("h-9 w-full bg-card dark:bg-input/30", inputClass)}
            {...restInputProps}
          >
            {icon && (
              <InputGroupAddon className="[&>svg]:size-4">{icon}</InputGroupAddon>
            )}
            {(isLoading || suffix) && (
              <InputGroupAddon align="inline-end">
                {isLoading && <Spinner className="text-muted-foreground" />}
                {suffix}
              </InputGroupAddon>
            )}
          </ComboboxInput>
        </div>

        <ComboboxContent anchor={anchorRef} className="min-w-(--anchor-width)">
          <SliderLoader isVisible={isLoading} className="absolute inset-x-0 top-0 z-10" />
          <ComboboxEmpty className="items-center gap-2 py-6">
            {isLoading ? (
              "Searching…"
            ) : (
              <>
                <SearchX className="size-4" aria-hidden />
                {emptyMessage}
              </>
            )}
          </ComboboxEmpty>
          <ComboboxList className="max-h-72">{children(items)}</ComboboxList>
        </ComboboxContent>
      </Combobox>
    </SearchWrapperContext.Provider>
  );
}

interface SearchItemProps<T> {
  item: T;
  index: number;
  children: ReactNode;
  className?: string;
}

/** One result row inside a searchable input (shadcn `ComboboxItem`). */
export function SelectableItem<T>({
  item,
  index,
  children,
  className,
}: SearchItemProps<T>) {
  return (
    <ComboboxItem
      value={item}
      index={index}
      className={cn("cursor-pointer gap-3 rounded-md px-2.5 py-2 pr-2.5", className)}
    >
      {children}
    </ComboboxItem>
  );
}
