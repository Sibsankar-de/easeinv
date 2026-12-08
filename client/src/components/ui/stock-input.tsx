"use client";

import { useSelector } from "react-redux";
import { InputGroupText } from "@/components/ui/input-group";
import { SelectOptionType } from "@/types/SelectType";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { convertUnit } from "@/utils/conversion";
import { Input, InputType } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/utils/cn";

interface StockInputType extends InputType {
  unit?: string;
  isSelect?: boolean;
  onUnitChange?: (unit: string) => void;
  options?: SelectOptionType[];
}

/**
 * Quantity input with its unit. A fixed unit renders as an inline addon;
 * selectable units render as an attached Select (button-group style).
 */
export const StockInput = ({
  unit,
  isSelect = false,
  onUnitChange,
  options = [],
  className,
  ...props
}: StockInputType) => {
  const {
    data: { storeSettings },
  } = useSelector(selectCurrentStoreState);

  const resolvedUnit = convertUnit(unit || "", storeSettings.customUnits);
  const showSelect = isSelect && options.length > 1;

  if (!showSelect) {
    return (
      <Input
        type="number"
        className={className}
        suffix={
          resolvedUnit ? <InputGroupText>{resolvedUnit}</InputGroupText> : undefined
        }
        {...props}
      />
    );
  }

  return (
    <div className={cn("flex w-full", className)}>
      <Input
        type="number"
        className="min-w-16 flex-1 rounded-r-none [&_[data-slot=input-group]]:rounded-r-none"
        {...props}
      />
      <Select
        value={unit}
        onChange={onUnitChange}
        options={options}
        disabled={props.disabled}
        className="w-24 shrink-0 [&_[data-slot=select-trigger]]:rounded-l-none [&_[data-slot=select-trigger]]:border-l-0 [&_[data-slot=select-trigger]]:bg-muted"
      />
    </div>
  );
};
