"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "@/utils/toast";
import { PricePerQuantityType, UnitGroupType } from "@/types/dto/productDto";
import { StockInput } from "@/components/ui/stock-input";
import { calculateProfit } from "@/utils/price-calculator";
import { cn } from "@/utils/cn";
import { SelectOptionType } from "@/types/SelectType";
import { PriceInput } from "@/components/ui/price-input";

export const PriceBreakdownInput = ({
  value,
  onChange,
  baseUnit,
  buyingPricePerItem,
  unitOptions,
  unitGroups,
}: {
  value?: PricePerQuantityType[];
  onChange?: (e: PricePerQuantityType[]) => void;
  baseUnit: string;
  buyingPricePerItem?: number;
  unitOptions: SelectOptionType[];
  unitGroups: UnitGroupType[];
}) => {
  const [priceBreakdowns, setPriceBreakdowns] = useState<
    PricePerQuantityType[]
  >([{ id: 1, price: 0, quantity: 0, unit: baseUnit, profitMargin: 0 }]);

  useEffect(() => {
    if (value && value.length > 0) {
      setPriceBreakdowns(value);
    }
  }, [value]);

  // Sync the first breakdown's unit when baseUnit changes (create mode, no value loaded)
  useEffect(() => {
    if (!value || value.length === 0) {
      setPriceBreakdowns([
        { id: 1, price: 0, quantity: 0, unit: baseUnit, profitMargin: 0 },
      ]);
    }
  }, [baseUnit]);

  function handleAddNewBreakdown() {
    const lastBreakdown = priceBreakdowns[priceBreakdowns.length - 1];
    // Check if the last item has valid data before adding new
    if (
      priceBreakdowns.length > 0 &&
      (!lastBreakdown.price || !lastBreakdown.quantity)
    ) {
      toast.warn("Fill the current breakdown first.");
      return;
    }

    const maxId = priceBreakdowns.reduce(
      (max, bd) => Math.max(max, bd.id || 0),
      0,
    );

    const newBreakdown: PricePerQuantityType = {
      id: maxId + 1,
      price: 0,
      quantity: 0,
      unit: baseUnit,
      profitMargin: 0,
    };

    const updatedList = [...priceBreakdowns, newBreakdown];
    setPriceBreakdowns(updatedList);
    onChange?.(updatedList);
  }

  function handleDeleteBreakdown(id: number) {
    const updatedList = priceBreakdowns.filter((bd) => bd.id !== id);
    setPriceBreakdowns(updatedList);
    onChange?.(updatedList);
  }

  function handleUpdateBreakdown(breakdown: PricePerQuantityType) {
    const { id, price, quantity, unit } = breakdown;

    const breakdownlist = [...priceBreakdowns];
    const editIndex = breakdownlist.findIndex((e) => e.id === id);

    if (editIndex === -1) return;

    // update item
    breakdownlist[editIndex] = {
      ...breakdownlist[editIndex],
      price,
      quantity,
      unit,
    };

    // calculate profit using UPDATED values
    if (price > 0 && quantity > 0 && buyingPricePerItem) {
      const multiplier =
        unitGroups.find((ug) => ug.unit === unit)?.multiplier || 1;

      const costPerItem = price / (quantity * multiplier);
      const profitMargin = calculateProfit(buyingPricePerItem, costPerItem);

      breakdownlist[editIndex] = {
        ...breakdownlist[editIndex],
        profitMargin,
      };
    }

    setPriceBreakdowns(breakdownlist);
    onChange?.(breakdownlist);
  }

  return (
    <div>
      {priceBreakdowns.map((item, index) => {
        return (
          <div key={item.id} className="flex gap-3 items-center max-w-2xl mb-2">
            <BreakdownItem
              item={item}
              id={item.id!}
              onInputChange={handleUpdateBreakdown}
              unitOptions={unitOptions}
            />
            {index === priceBreakdowns.length - 1 ? (
              <Button
                type="button"
                className="py-2"
                onClick={handleAddNewBreakdown}
              >
                <Plus size={18} />
              </Button>
            ) : (
              <Button
                variant="none"
                type="button"
                className="py-2 bg-destructive/20 text-destructive hover:bg-destructive/20 hover:text-destructive"
                onClick={() => handleDeleteBreakdown(item.id)}
              >
                <Trash2 size={18} />
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
};

function BreakdownItem({
  id,
  item,
  onInputChange,
  unitOptions,
}: {
  id: number;
  onInputChange: (i: PricePerQuantityType) => void;
  item: PricePerQuantityType;
  unitOptions: SelectOptionType[];
}) {
  // 1. Local state for string inputs
  const [localInputs, setLocalInputs] = useState({
    price: item.price ? String(item.price) : "",
    quantity: item.quantity ? String(item.quantity) : "",
  });

  useEffect(() => {
    setLocalInputs((prev) => {
      const newInputs = { ...prev };
      let hasChanged = false;

      // Check Price
      const currentLocalPrice = parseFloat(prev.price || "0");
      if (item.price !== currentLocalPrice) {
        newInputs.price = item.price ? String(item.price) : "";
        hasChanged = true;
      }

      // Check Quantity
      const currentLocalQty = parseFloat(prev.quantity || "0");
      if (item.quantity !== currentLocalQty) {
        newInputs.quantity = item.quantity ? String(item.quantity) : "";
        hasChanged = true;
      }

      return hasChanged ? newInputs : prev;
    });
  }, [item.price, item.quantity]);

  const handleInputChange = (key: keyof PricePerQuantityType, value: any) => {
    onInputChange({
      ...item,
      id: id,
      [key]: value,
    });
  };

  const handleLocalChange = (key: "price" | "quantity", value: string) => {
    setLocalInputs((prev) => ({ ...prev, [key]: value }));

    const numValue = parseFloat(value);
    const safeValue = isNaN(numValue) ? 0 : numValue;
    handleInputChange(key, safeValue);
  };

  function getColor(profit: number) {
    if (profit > 0) return "text-success";
    else if (profit < 0) return "text-destructive";
    else return "text-foreground/80";
  }

  return (
    <div className="flex items-center gap-3">
      <PriceInput
        placeholder="Enter price"
        id={"price-" + id}
        value={localInputs.price}
        onValueChange={(e) => handleLocalChange("price", e)}
      />
      <p className="text-muted-foreground">/</p>
      <StockInput
        id={"stock-" + id}
        placeholder="Enter quantity"
        value={localInputs.quantity}
        unit={item.unit}
        isSelect={true}
        options={unitOptions}
        onValueChange={(e) => handleLocalChange("quantity", e)}
        onUnitChange={(u) => handleInputChange("unit", u)}
      />
      {item.profitMargin !== undefined && (
        <div
          className={cn(
            "flex flex-col text-[0.8em] text-center px-3",
            "bg-muted border border-input rounded-lg text-foreground/80",
          )}
        >
          <span>Margin</span>
          <span className={cn(getColor(item.profitMargin))}>
            {item.profitMargin}%
          </span>
        </div>
      )}
    </div>
  );
}
