"use client";

import { Plus } from "lucide-react";
import { useMemo, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BillItemType } from "@/types/dto/invoiceDto";
import { useSelector } from "react-redux";
import { SecondaryInput } from "@/components/ui/secondary-input";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { ConditionalDiv } from "@/components/ui/conditional-div";
import { ToggleButton } from "@/components/ui/toggle-button";
import { BillingSectionRow } from "./BillingSectionRow";
import { roundToDecimal } from "@/utils/conversion";
import { ProductDto } from "@/types/dto/productDto";
import { calculatePrice } from "@/utils/price-calculator";

const generateRandomId = () => {
  return Math.floor(1000 + Math.random() * 9000).toString();
};

export type BillCalculationsType = {
  subTotal: number;
  taxAmount: number;
  discountAmount: number;
  discountPercent?: number;
  total: number;
  totalProfit: number;
  roundupTotal: boolean;
};

interface BillingFormProps {
  data?: {
    items?: BillItemType[];
    calculations?: Partial<BillCalculationsType> & {
      paidAmount?: number;
      dueAmount?: number;
    };
  };
  onPaidAmountChange?: (paidAmount: number) => void;
  onBillChange: (data: {
    items: BillItemType[];
    calculations: BillCalculationsType;
  }) => void;
}

export const BillingForm = ({
  data,
  onPaidAmountChange,
  onBillChange,
}: BillingFormProps) => {
  const {
    data: { storeSettings, currencySymbol },
  } = useSelector(selectCurrentStoreState);

  const initialBillItem: BillItemType = {
    id: generateRandomId(),
    product: undefined,
    netQuantity: 0,
    totalPrice: 0,
    totalProfit: 0,
    stockUnit: "",
  };

  const [items, setItems] = useState<BillItemType[]>(
    data?.items && data.items.length > 0 ? data.items : [initialBillItem],
  );
  const [discountPercent, setDiscountPercent] = useState(
    data?.calculations?.discountPercent
      ? String(data.calculations.discountPercent)
      : "",
  );
  const [roundupTotal, setRoundupTotal] = useState<boolean>(
    data?.calculations?.roundupTotal ??
      (storeSettings?.roundupInvoiceTotal || false),
  );

  const propPaidAmount = data?.calculations?.paidAmount ?? 0;
  const propDueAmount = data?.calculations?.dueAmount ?? 0;
  const [paidInputStr, setPaidInputStr] = useState<string>(
    String(propPaidAmount),
  );
  const [prevPaidAmount, setPrevPaidAmount] = useState<number>(propPaidAmount);

  if (propPaidAmount !== prevPaidAmount) {
    setPrevPaidAmount(propPaidAmount);
    setPaidInputStr(String(propPaidAmount));
  }

  const calculations: BillCalculationsType = useMemo(() => {
    const subTotal = roundToDecimal(
      items.reduce((sum, item) => sum + item.totalPrice, 0),
    );
    const subTotalProfit = items.reduce(
      (sum, item) => sum + item.totalProfit,
      0,
    );
    const taxAmount = 0;
    const discountAmount = roundToDecimal(
      (Number(discountPercent) * subTotal) / 100,
    );
    let total = roundToDecimal(subTotal + taxAmount - Number(discountAmount));

    if (roundupTotal) total = Math.round(total);

    const totalProfit = subTotalProfit - discountAmount;

    return {
      subTotal,
      taxAmount,
      discountAmount,
      discountPercent: Number(discountPercent) || 0,
      total,
      totalProfit,
      roundupTotal,
    };
  }, [items, discountPercent, roundupTotal]);

  const addItem = () => {
    setItems([
      ...items,
      {
        id: generateRandomId(),
        product: undefined,
        netQuantity: 0,
        totalPrice: 0,
        totalProfit: 0,
        stockUnit: "",
      },
    ]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter((item) => item.id !== id));
    }
  };

  const updateItem = (item: BillItemType) => {
    setItems((prev) => {
      const list = [...prev];
      const index = list.findIndex((e) => e.id === item.id);
      if (index !== -1) list[index] = { ...item };
      return list;
    });
  };

  const handleSelectProduct = (rowId: string, product: ProductDto) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product?.id === product.id && item.id !== rowId,
      );

      if (existingIndex !== -1) {
        const existingItem = prev[existingIndex];
        const newQuantity = (existingItem.netQuantity || 0) + 1;
        const currentUnit = existingItem.stockUnit || product.stockUnit;

        const calc = calculatePrice(newQuantity, product.pricePerQuantity, {
          baseUnit: product.stockUnit,
          selectedUnit: currentUnit,
          unitGroups: product.unitGroups ?? [],
        });

        const updatedExistingItem: BillItemType = {
          ...existingItem,
          netQuantity: newQuantity,
          pricePerQuantity: calc.chosenTier,
          totalPrice: calc.price,
          totalProfit: calc.profit,
          stockUnit: currentUnit,
        };

        const updatedList = [...prev];
        updatedList[existingIndex] = updatedExistingItem;

        const currentIndex = updatedList.findIndex((item) => item.id === rowId);
        if (currentIndex !== -1) {
          updatedList[currentIndex] = {
            id: rowId,
            product: undefined,
            netQuantity: 0,
            totalPrice: 0,
            totalProfit: 0,
            stockUnit: "",
          };
        }

        return updatedList;
      }

      const currentIndex = prev.findIndex((item) => item.id === rowId);
      if (currentIndex === -1) return prev;

      const quantity = 1;
      const calc = calculatePrice(quantity, product.pricePerQuantity, {
        baseUnit: product.stockUnit,
        selectedUnit: product.stockUnit,
        unitGroups: product.unitGroups ?? [],
      });

      const newItem: BillItemType = {
        ...prev[currentIndex],
        product: product,
        pricePerQuantity: calc.chosenTier,
        netQuantity: quantity,
        totalPrice: calc.price,
        stockUnit: product.stockUnit,
        totalProfit: calc.profit,
      };

      const updatedList = [...prev];
      updatedList[currentIndex] = newItem;
      return updatedList;
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "i") {
        e.preventDefault();
        addItem();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  useEffect(() => {
    const filteredItems = items.filter((e) => Boolean(e.product?.id));
    onBillChange({
      items: filteredItems,
      calculations,
    });
  }, [items, calculations, onBillChange]);

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <Label className="text-foreground">Items</Label>
          <Button onClick={addItem} variant="outline" className="text-primary">
            <Plus className="w-4 h-4" />
            Add Item
          </Button>
        </div>

        <div className="border border-border rounded-lg">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left text-foreground/80 px-2 py-3">
                  Product name
                </th>
                <th className="text-center text-foreground/80 px-2 py-3 w-60">
                  Quantity
                </th>
                <th className="text-center text-foreground/80 px-2 py-3 w-36">
                  Price ({currencySymbol})
                </th>
                <th className="w-12"></th>
              </tr>
            </thead>

            <tbody>
              {items.map((item, index) => (
                <BillingSectionRow
                  id={item.id}
                  key={item.id}
                  item={item}
                  index={index}
                  onFieldUpdate={updateItem}
                  onSelectProduct={(product) =>
                    handleSelectProduct(item.id, product)
                  }
                  onRemoveItem={removeItem}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Totals */}
      <div className="flex flex-col sm:flex-row justify-between gap-6">
        <div className="space-y-4">
          <div>
            <Label>Discounts</Label>
            <SecondaryInput
              type="number"
              placeholder="Discount percent (%)"
              field="%"
              onValueChange={(e) => setDiscountPercent(e)}
              value={discountPercent}
            />
          </div>
          <div className="flex items-center gap-4">
            <Label htmlFor="round-total" className="mb-0">
              Roundup total
            </Label>
            <ToggleButton
              id="round-total"
              isActive={roundupTotal}
              onChange={(e) => setRoundupTotal(e)}
            />
          </div>
        </div>

        <div className="w-full sm:w-80">
          <div className="space-y-3 mb-4 pb-4 border-b border-border">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="text-foreground tabular-nums">
                {currencySymbol}
                {calculations.subTotal}
              </span>
            </div>

            <ConditionalDiv
              condition={storeSettings?.defaultTaxRate}
              className="flex items-center justify-between"
            >
              <span className="text-muted-foreground">
                Tax ({storeSettings?.defaultTaxRate}%)
              </span>
              <span className="text-foreground tabular-nums">
                {currencySymbol}0
              </span>
            </ConditionalDiv>

            <ConditionalDiv
              condition={calculations.discountAmount}
              className="flex items-center justify-between"
            >
              <span className="text-muted-foreground">
                Discount (
                <span className="text-success">{discountPercent}%</span>)
              </span>
              <span className="text-success tabular-nums">
                - {currencySymbol}
                {calculations.discountAmount}
              </span>
            </ConditionalDiv>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-foreground">Total</span>
              <span className="text-foreground tabular-nums">
                {currencySymbol}
                {calculations.total}
              </span>
            </div>

            <div className="w-full flex items-center justify-between">
              <span>Paid Amount</span>
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                className="w-32 text-right tabular-nums"
                value={paidInputStr}
                onValueChange={(val) => {
                  if (val === "") {
                    setPaidInputStr("");
                    setPrevPaidAmount(0);
                    onPaidAmountChange?.(0);
                    return;
                  }
                  const parsed = Math.max(0, Number(val) || 0);
                  setPaidInputStr(Number(val) < 0 ? "0" : val);
                  setPrevPaidAmount(parsed);
                  onPaidAmountChange?.(roundToDecimal(parsed));
                }}
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-foreground">Due Amount</span>
              <span className="text-foreground tabular-nums">
                {currencySymbol}
                {propDueAmount}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
