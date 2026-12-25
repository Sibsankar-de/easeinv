import { PricePerQuantityDto, UnitGroupDto } from "../schemas/product.schema";

export type UnitOptions = {
  baseUnit: string;
  selectedUnit: string;
  unitGroups: UnitGroupDto[];
};

export type CalculatedPriceResult = {
  price: number;
  profit: number;
  chosenTier?: PricePerQuantityDto;
};

export function calculatePrice(
  quantity: number,
  tiers: PricePerQuantityDto[],
  unitOptions: UnitOptions,
): CalculatedPriceResult {
  const validTiers = tiers.filter((t) => t.quantity > 0);
  if (validTiers.length === 0) {
    return { price: 0, profit: 0 };
  }

  const { baseUnit, selectedUnit, unitGroups } = unitOptions;
  const unitTiers = validTiers.filter((t) => t.unit === selectedUnit);

  if (unitTiers.length > 0) {
    const sorted = [...unitTiers].sort((a, b) => a.quantity - b.quantity);
    let chosen = sorted[0];

    for (const tier of sorted) {
      if (tier.quantity <= quantity) {
        chosen = tier;
      } else {
        break;
      }
    }

    const unitPrice = chosen.price / chosen.quantity;
    const totalPrice = Number((quantity * unitPrice).toFixed(2));
    const totalProfit = Number(
      (((chosen.profitMargin ?? 0) / 100) * quantity).toFixed(2),
    );
    return { price: totalPrice, profit: totalProfit, chosenTier: chosen };
  }

  let selectedMultiplier = 1;
  if (selectedUnit !== baseUnit) {
    const match = unitGroups.find((g) => g.unit === selectedUnit);
    if (match && match.multiplier > 0) {
      selectedMultiplier = match.multiplier;
    }
  }

  const effectiveQuantity = quantity * selectedMultiplier;
  const baseTiers = validTiers.filter((t) => t.unit === baseUnit);

  let chosen: PricePerQuantityDto;
  let unitPrice: number;

  if (baseTiers.length > 0) {
    const sorted = [...baseTiers].sort((a, b) => a.quantity - b.quantity);
    chosen = sorted[0];

    for (const tier of sorted) {
      if (tier.quantity <= effectiveQuantity) {
        chosen = tier;
      } else {
        break;
      }
    }

    unitPrice = chosen.price / chosen.quantity;
  } else {
    chosen = validTiers[0];
    const match = unitGroups.find((g) => g.unit === chosen.unit);
    const tierMultiplier = match && match.multiplier > 0 ? match.multiplier : 1;
    unitPrice = chosen.price / (chosen.quantity * tierMultiplier);
  }

  const totalPrice = Number((effectiveQuantity * unitPrice).toFixed(2));
  const totalProfit = Number(
    (((chosen.profitMargin ?? 0) / 100) * effectiveQuantity).toFixed(2),
  );
  return { price: totalPrice, profit: totalProfit, chosenTier: chosen };
}
