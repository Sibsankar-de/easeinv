export type PredefinedVariantValue = {
  label: string;
  swatch?: string;
};

export type PredefinedVariantType = {
  key: string;
  name: string;
  placeholder: string;
  values: PredefinedVariantValue[];
};

export const PREDEFINED_VARIANT_TYPES: PredefinedVariantType[] = [
  {
    key: "color",
    name: "Color",
    placeholder: "e.g. Black, Clear, Blue",
    values: [
      { label: "Black", swatch: "#18181b" },
      { label: "White", swatch: "#ffffff" },
      { label: "Clear", swatch: "transparent" },
      { label: "Gray", swatch: "#6b7280" },
      { label: "Red", swatch: "#ef4444" },
      { label: "Blue", swatch: "#3b82f6" },
      { label: "Navy", swatch: "#1e3a8a" },
      { label: "Green", swatch: "#22c55e" },
      { label: "Yellow", swatch: "#eab308" },
      { label: "Orange", swatch: "#f97316" },
      { label: "Purple", swatch: "#a855f7" },
      { label: "Pink", swatch: "#ec4899" },
      { label: "Brown", swatch: "#92400e" },
      { label: "Beige", swatch: "#d6c7b2" },
      { label: "Gold", swatch: "#d4af37" },
      { label: "Silver", swatch: "#c0c0c0" },
    ],
  },
  {
    key: "size",
    name: "Size",
    placeholder: "e.g. S, M, L, XL",
    values: [
      { label: "XS" },
      { label: "S" },
      { label: "M" },
      { label: "L" },
      { label: "XL" },
      { label: "XXL" },
      { label: "XXXL" },
      { label: "Free Size" },
    ],
  },
  {
    key: "material",
    name: "Material",
    placeholder: "e.g. Cotton, Wood, Metal",
    values: [
      { label: "Cotton" },
      { label: "Polyester" },
      { label: "Leather" },
      { label: "Wood" },
      { label: "Metal" },
      { label: "Ceramic" },
      { label: "Glass" },
      { label: "Plastic" },
      { label: "Silicone" },
      { label: "Stainless Steel" },
    ],
  },
  {
    key: "style",
    name: "Style",
    placeholder: "e.g. Classic, Minimal, Illustrative",
    values: [
      { label: "Classic" },
      { label: "Modern" },
      { label: "Minimal" },
      { label: "Vintage" },
      { label: "Illustrative" },
      { label: "Abstract" },
    ],
  },
  {
    key: "frame-style",
    name: "Frame style",
    placeholder: "e.g. Canvas, Clip, Framed",
    values: [
      { label: "Canvas" },
      { label: "Clip" },
      { label: "Framed" },
      { label: "Unframed" },
      { label: "Wood Frame" },
      { label: "Metal Frame" },
    ],
  },
  {
    key: "finish",
    name: "Finish",
    placeholder: "e.g. Matte, Glossy, Satin",
    values: [
      { label: "Matte" },
      { label: "Glossy" },
      { label: "Satin" },
      { label: "Textured" },
      { label: "Brushed" },
    ],
  },
  {
    key: "weight",
    name: "Weight",
    placeholder: "e.g. 250g, 500g, 1kg",
    values: [
      { label: "100g" },
      { label: "250g" },
      { label: "500g" },
      { label: "1kg" },
      { label: "2kg" },
      { label: "5kg" },
    ],
  },
  {
    key: "volume",
    name: "Volume",
    placeholder: "e.g. 250ml, 500ml, 1L",
    values: [
      { label: "100ml" },
      { label: "250ml" },
      { label: "500ml" },
      { label: "1L" },
      { label: "2L" },
    ],
  },
  {
    key: "pack-size",
    name: "Pack size",
    placeholder: "e.g. Single, Pack of 3",
    values: [
      { label: "Single" },
      { label: "Pack of 2" },
      { label: "Pack of 3" },
      { label: "Pack of 6" },
      { label: "Pack of 12" },
    ],
  },
];

export function findPredefinedVariant(
  optionName: string,
): PredefinedVariantType | undefined {
  const normalized = optionName.trim().toLowerCase();
  if (!normalized) return undefined;
  return PREDEFINED_VARIANT_TYPES.find(
    (preset) => preset.name.toLowerCase() === normalized,
  );
}

const COLOR_SWATCH_LOOKUP = new Map<string, string>(
  (PREDEFINED_VARIANT_TYPES.find((t) => t.key === "color")?.values ?? [])
    .filter((v) => v.swatch !== undefined)
    .map((v) => [v.label.toLowerCase(), v.swatch!]),
);

export function getVariantValueSwatch(
  optionName: string,
  value: string,
): string | undefined {
  const isColorOption =
    optionName.trim().toLowerCase().includes("color") ||
    optionName.trim().toLowerCase().includes("colour");
  if (!isColorOption) return undefined;
  return COLOR_SWATCH_LOOKUP.get(value.trim().toLowerCase());
}
