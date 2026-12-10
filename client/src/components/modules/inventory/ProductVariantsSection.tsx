"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  ImagePlus,
  ListFilter,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriceInput } from "@/components/ui/price-input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchInput } from "@/components/ui/search-input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { GalleryModal } from "../image-gallery/GalleryModal";
import { GalleryImageDto } from "@/types/dto/galleryImageDto";
import { ProductVariantType, VariantOptionType } from "@/types/dto/productDto";
import {
  PREDEFINED_VARIANT_TYPES,
  findPredefinedVariant,
  getVariantValueSwatch,
} from "@/constants/variantPresets";
import { cn } from "@/utils/cn";

const MAX_VARIANT_OPTIONS = 3;

const VARIANT_STOCK_FILTER_OPTIONS = [
  { key: "all", value: "All" },
  { key: "in_stock", value: "In stock" },
  { key: "out_of_stock", value: "Out of stock" },
];

interface ProductVariantsSectionProps {
  variantOptions: VariantOptionType[];
  variants: ProductVariantType[];
  onChange: (
    variantOptions: VariantOptionType[],
    variants: ProductVariantType[],
  ) => void;
  defaultPrice?: number;
  defaultStock?: number;
  baseUnitLabel?: string;
  trackInventory?: boolean;
  disabled?: boolean;
}

function getCanonicalOptionsKey(options: Record<string, string>) {
  return Object.entries(options)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k.trim().toLowerCase()}=${v.trim().toLowerCase()}`)
    .join("|");
}

function isSubsetMatch(
  subset: Record<string, string>,
  superset: Record<string, string>,
) {
  const entries = Object.entries(subset);
  if (entries.length === 0) return false;
  return entries.every(
    ([k, v]) =>
      superset[k] !== undefined &&
      superset[k].trim().toLowerCase() === v.trim().toLowerCase(),
  );
}

/**
 * Generates Cartesian combinations from active variant options while
 * preserving existing variant pricing, stock, SKU, and image assignments.
 */
function buildVariantsFromOptions(
  options: VariantOptionType[],
  prevVariants: ProductVariantType[],
  defaultPrice: number,
  defaultStock: number,
): ProductVariantType[] {
  const validOptions = options.filter(
    (opt) => opt.name.trim() && opt.values.length > 0,
  );
  if (validOptions.length === 0) return [];

  let combos: Record<string, string>[] = [{}];
  for (const option of validOptions) {
    const next: Record<string, string>[] = [];
    for (const combo of combos) {
      for (const value of option.values) {
        next.push({ ...combo, [option.name]: value });
      }
    }
    combos = next;
  }

  const prevByKey = new Map<string, ProductVariantType>();
  for (const v of prevVariants) {
    prevByKey.set(getCanonicalOptionsKey(v.options), v);
  }

  const claimedSubsetIds = new Set<number>();

  return combos.map((optMap, index) => {
    const title = validOptions.map((o) => optMap[o.name]).join(" / ");
    const exactMatch = prevByKey.get(getCanonicalOptionsKey(optMap));
    if (exactMatch) {
      return {
        ...exactMatch,
        title,
        options: optMap,
        sortOrder: index,
      };
    }

    const subsetIndex = prevVariants.findIndex((pv) =>
      isSubsetMatch(pv.options, optMap),
    );
    if (subsetIndex !== -1) {
      const base = prevVariants[subsetIndex];
      const isFirstClaim = !claimedSubsetIds.has(subsetIndex);
      claimedSubsetIds.add(subsetIndex);
      return {
        title,
        options: optMap,
        sku: isFirstClaim ? (base.sku ?? "") : "",
        gtin: isFirstClaim ? (base.gtin ?? null) : null,
        price: base.price,
        stock: isFirstClaim ? base.stock : 0,
        imageId: base.imageId ?? null,
        imageUrl: base.imageUrl ?? null,
        sortOrder: index,
      };
    }

    return {
      title,
      options: optMap,
      sku: "",
      gtin: null,
      price: defaultPrice,
      stock: defaultStock,
      imageId: null,
      imageUrl: null,
      sortOrder: index,
    };
  });
}

function getVariantRowKey(variant: ProductVariantType) {
  return variant.id || getCanonicalOptionsKey(variant.options);
}

export const ProductVariantsSection = ({
  variantOptions,
  variants,
  onChange,
  defaultPrice = 0,
  defaultStock = 0,
  baseUnitLabel = "pcs",
  trackInventory = false,
  disabled = false,
}: ProductVariantsSectionProps) => {
  // Option editor state: null = none, -1 = adding new, >=0 = editing index
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftName, setDraftName] = useState("");
  const [isCustomName, setIsCustomName] = useState(false);
  const [draftValues, setDraftValues] = useState<string[]>([]);
  const [draftValueInput, setDraftValueInput] = useState("");
  const [optionError, setOptionError] = useState("");

  // Drag reorder state for options & draft values
  const [draggedOptIndex, setDraggedOptIndex] = useState<number | null>(null);
  const [draggedValIndex, setDraggedValIndex] = useState<number | null>(null);

  // Grouping, filtering, selection & collapse state
  const [groupBy, setGroupBy] = useState<string>("");
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});
  const [showFilters, setShowFilters] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "out_of_stock">("all");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  // Bulk edit popover state
  const [bulkPriceOpen, setBulkPriceOpen] = useState(false);
  const [bulkPriceInput, setBulkPriceInput] = useState("");
  const [bulkStockOpen, setBulkStockOpen] = useState(false);
  const [bulkStockInput, setBulkStockInput] = useState("");

  // Image picker modal state
  const [imagePickerTarget, setImagePickerTarget] = useState<{
    keys: string[];
    currentImage?: { imageId: string; url: string; name: string } | null;
  } | null>(null);

  const effectiveGroupBy = useMemo(() => {
    if (variantOptions.length <= 1) return "";
    if (groupBy && variantOptions.some((o) => o.name === groupBy)) {
      return groupBy;
    }
    return variantOptions[0].name;
  }, [variantOptions, groupBy]);

  const activePreset = useMemo(
    () => findPredefinedVariant(draftName),
    [draftName],
  );

  const usedOptionNames = useMemo(
    () =>
      new Set(
        variantOptions
          .filter((_, idx) => idx !== editingIndex)
          .map((o) => o.name.trim().toLowerCase()),
      ),
    [variantOptions, editingIndex],
  );

  const startNewOption = () => {
    if (variantOptions.length >= MAX_VARIANT_OPTIONS) return;
    setEditingIndex(-1);
    setDraftName("");
    setIsCustomName(false);
    setDraftValues([]);
    setDraftValueInput("");
    setOptionError("");
  };

  const startEditOption = (index: number) => {
    if (disabled) return;
    const opt = variantOptions[index];
    setEditingIndex(index);
    setDraftName(opt.name);
    setIsCustomName(!findPredefinedVariant(opt.name));
    setDraftValues([...opt.values]);
    setDraftValueInput("");
    setOptionError("");
  };

  const cancelOptionEdit = () => {
    setEditingIndex(null);
    setDraftName("");
    setIsCustomName(false);
    setDraftValues([]);
    setDraftValueInput("");
    setOptionError("");
  };

  const addDraftValue = (rawVal?: string) => {
    const val = (rawVal ?? draftValueInput).trim();
    if (!val) return;
    const exists = draftValues.some(
      (v) => v.toLowerCase() === val.toLowerCase(),
    );
    if (exists) {
      setOptionError(`Value "${val}" already exists.`);
      return;
    }
    setDraftValues((prev) => [...prev, val]);
    setDraftValueInput("");
    setOptionError("");
  };

  const togglePresetValue = (label: string) => {
    const existingIdx = draftValues.findIndex(
      (v) => v.toLowerCase() === label.toLowerCase(),
    );
    if (existingIdx !== -1) {
      setDraftValues((prev) => prev.filter((_, idx) => idx !== existingIdx));
    } else {
      setDraftValues((prev) => [...prev, label]);
    }
    setOptionError("");
  };

  const updateDraftValue = (valIndex: number, nextVal: string) => {
    setDraftValues((prev) =>
      prev.map((v, idx) => (idx === valIndex ? nextVal : v)),
    );
    if (optionError) setOptionError("");
  };

  const removeDraftValue = (valIndex: number) => {
    setDraftValues((prev) => prev.filter((_, idx) => idx !== valIndex));
    setOptionError("");
  };

  const handleDraftValueDrop = (toIndex: number) => {
    if (draggedValIndex === null || draggedValIndex === toIndex) {
      setDraggedValIndex(null);
      return;
    }
    const next = [...draftValues];
    const [moved] = next.splice(draggedValIndex, 1);
    next.splice(toIndex, 0, moved);
    setDraggedValIndex(null);
    setDraftValues(next);
  };

  const saveOptionEdit = () => {
    const trimmedName = draftName.trim();
    if (!trimmedName) {
      setOptionError("Option name is required.");
      return;
    }

    if (usedOptionNames.has(trimmedName.toLowerCase())) {
      setOptionError(`Option "${trimmedName}" already exists.`);
      return;
    }

    const cleanedValues = draftValues.map((v) => v.trim()).filter(Boolean);
    const pendingVal = draftValueInput.trim();
    if (
      pendingVal &&
      !cleanedValues.some((v) => v.toLowerCase() === pendingVal.toLowerCase())
    ) {
      cleanedValues.push(pendingVal);
    }

    // Deduplicate case-insensitively while keeping first occurrence
    const seen = new Set<string>();
    const finalValues: string[] = [];
    for (const val of cleanedValues) {
      const lower = val.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        finalValues.push(val);
      }
    }

    if (finalValues.length === 0) {
      setOptionError("Add at least one option value.");
      return;
    }

    let updatedOptions: VariantOptionType[];
    let mappedPrevVariants = variants;

    if (editingIndex === -1) {
      updatedOptions = [
        ...variantOptions,
        { name: trimmedName, values: finalValues },
      ];
    } else if (editingIndex !== null) {
      const oldName = variantOptions[editingIndex].name;
      updatedOptions = variantOptions.map((opt, idx) =>
        idx === editingIndex
          ? { name: trimmedName, values: finalValues }
          : opt,
      );
      if (oldName !== trimmedName) {
        mappedPrevVariants = variants.map((v) => {
          const nextOpts = { ...v.options };
          if (oldName in nextOpts) {
            nextOpts[trimmedName] = nextOpts[oldName];
            delete nextOpts[oldName];
          }
          return { ...v, options: nextOpts };
        });
        if (groupBy === oldName) {
          setGroupBy(trimmedName);
        }
      }
    } else {
      return;
    }

    const updatedVariants = buildVariantsFromOptions(
      updatedOptions,
      mappedPrevVariants,
      defaultPrice,
      defaultStock,
    );
    onChange(updatedOptions, updatedVariants);
    setSelectedKeys(new Set());
    cancelOptionEdit();
  };

  const deleteOption = (index: number) => {
    const removedOption = variantOptions[index];
    const updatedOptions = variantOptions.filter((_, idx) => idx !== index);

    const cleanedPrev = variants.map((v) => {
      const nextOpts = { ...v.options };
      delete nextOpts[removedOption.name];
      return { ...v, options: nextOpts };
    });

    const updatedVariants = buildVariantsFromOptions(
      updatedOptions,
      cleanedPrev,
      defaultPrice,
      defaultStock,
    );
    onChange(updatedOptions, updatedVariants);
    setSelectedKeys(new Set());

    if (editingIndex === index) {
      cancelOptionEdit();
    } else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
  };

  const handleOptionDrop = (toIndex: number) => {
    if (draggedOptIndex === null || draggedOptIndex === toIndex) {
      setDraggedOptIndex(null);
      return;
    }
    const reordered = [...variantOptions];
    const [moved] = reordered.splice(draggedOptIndex, 1);
    reordered.splice(toIndex, 0, moved);
    setDraggedOptIndex(null);

    const updatedVariants = buildVariantsFromOptions(
      reordered,
      variants,
      defaultPrice,
      defaultStock,
    );
    onChange(reordered, updatedVariants);
  };

  const updateVariantsByKeys = (
    keys: string[],
    patch: Partial<ProductVariantType>,
  ) => {
    const keySet = new Set(keys);
    const next = variants.map((v) =>
      keySet.has(getVariantRowKey(v)) ? { ...v, ...patch } : v,
    );
    onChange(variantOptions, next);
  };

  const handleImageConfirm = (selected: GalleryImageDto[]) => {
    if (!imagePickerTarget) return;
    const picked = selected[0];
    if (picked) {
      updateVariantsByKeys(imagePickerTarget.keys, {
        imageId: picked.id,
        imageUrl: picked.url,
      });
    }
    setImagePickerTarget(null);
  };

  const filteredVariants = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return variants.filter((v) => {
      if (stockFilter === "in_stock" && (v.stock || 0) <= 0) return false;
      if (stockFilter === "out_of_stock" && (v.stock || 0) > 0) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        (v.sku && v.sku.toLowerCase().includes(q))
      );
    });
  }, [variants, searchFilter, stockFilter]);

  const groupedVariants = useMemo(() => {
    if (!effectiveGroupBy) return null;
    const groups = new Map<string, ProductVariantType[]>();
    for (const v of filteredVariants) {
      const groupVal = v.options[effectiveGroupBy] || "Other";
      if (!groups.has(groupVal)) {
        groups.set(groupVal, []);
      }
      groups.get(groupVal)!.push(v);
    }
    return Array.from(groups.entries());
  }, [filteredVariants, effectiveGroupBy]);

  const totalVariantStock = useMemo(
    () => variants.reduce((sum, v) => sum + (v.stock || 0), 0),
    [variants],
  );

  // Selection helpers
  const visibleKeys = useMemo(
    () => filteredVariants.map(getVariantRowKey),
    [filteredVariants],
  );
  const selectedVisibleCount = useMemo(
    () => visibleKeys.filter((k) => selectedKeys.has(k)).length,
    [visibleKeys, selectedKeys],
  );
  const allVisibleSelected =
    visibleKeys.length > 0 && selectedVisibleCount === visibleKeys.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < visibleKeys.length;

  const toggleKeysSelection = (keys: string[], shouldSelect: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (shouldSelect) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  };

  const allGroupsCollapsed =
    Boolean(groupedVariants?.length) &&
    groupedVariants!.every(([groupValue]) => collapsedGroups[groupValue]);

  const toggleAllGroupsCollapsed = () => {
    if (!groupedVariants) return;
    const targetState = !allGroupsCollapsed;
    const next: Record<string, boolean> = {};
    for (const [groupValue] of groupedVariants) {
      next[groupValue] = targetState;
    }
    setCollapsedGroups(next);
  };

  const optionNameSelectOptions = useMemo(() => {
    const presets = PREDEFINED_VARIANT_TYPES.filter(
      (p) => !usedOptionNames.has(p.name.toLowerCase()),
    ).map((p) => ({
      key: p.name,
      value: p.name,
    }));
    return [...presets, { key: "__custom__", value: "Custom..." }];
  }, [usedOptionNames]);

  const renderOptionEditor = () => (
    <div className="space-y-4 bg-muted/20 p-4">
      {/* Option Name: UI Select + Custom Input */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">
          Option name
        </label>
        <div
          className={cn(
            "grid grid-cols-1 gap-2",
            isCustomName && "sm:grid-cols-2",
          )}
        >
          <Select
            placeholder="Select option type..."
            value={isCustomName ? "__custom__" : draftName}
            options={optionNameSelectOptions}
            onChange={(val) => {
              if (val === "__custom__") {
                setIsCustomName(true);
                if (findPredefinedVariant(draftName)) {
                  setDraftName("");
                }
              } else {
                setIsCustomName(false);
                setDraftName(val);
              }
              if (optionError) setOptionError("");
            }}
            disabled={disabled}
          />
          {isCustomName && (
            <Input
              placeholder="Enter custom option name (e.g. Art style)"
              value={draftName}
              onValueChange={(val) => {
                setDraftName(val);
                if (optionError) setOptionError("");
              }}
              disabled={disabled}
              autoFocus
            />
          )}
        </div>
      </div>

      {/* Option Values: Shopify stacked inputs + custom input + preset quick-pick */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-foreground">
          Option values
        </label>

        {draftValues.length > 0 && (
          <div className="space-y-2">
            {draftValues.map((val, valIdx) => {
              const swatch = getVariantValueSwatch(draftName, val);
              return (
                <div
                  key={`val-${valIdx}`}
                  draggable={!disabled}
                  onDragStart={() => setDraggedValIndex(valIdx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDraftValueDrop(valIdx)}
                  onDragEnd={() => setDraggedValIndex(null)}
                  className={cn(
                    "flex items-center gap-2",
                    draggedValIndex === valIdx && "opacity-50",
                  )}
                >
                  <span
                    className="cursor-grab text-muted-foreground active:cursor-grabbing"
                    title="Drag to reorder value"
                  >
                    <GripVertical className="size-4" />
                  </span>
                  <Input
                    value={val}
                    onValueChange={(next) => updateDraftValue(valIdx, next)}
                    placeholder="Value"
                    disabled={disabled}
                    icon={
                      swatch !== undefined ? (
                        <ColorSwatchDot swatch={swatch} />
                      ) : undefined
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeDraftValue(valIdx)}
                    disabled={disabled}
                    aria-label={`Remove ${val}`}
                    className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {/* Custom Value Input Row */}
        <div className="flex items-center gap-2">
          {draftValues.length > 0 && <span className="w-4 shrink-0" />}
          <Input
            placeholder={
              activePreset?.placeholder ??
              "Add custom value and press Enter (e.g. Canvas, Clip)"
            }
            value={draftValueInput}
            onValueChange={(val) => {
              if (val.endsWith(",")) {
                addDraftValue(val.slice(0, -1));
                return;
              }
              setDraftValueInput(val);
              if (optionError) setOptionError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addDraftValue();
              }
            }}
            disabled={disabled}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => addDraftValue()}
            disabled={disabled || !draftValueInput.trim()}
            className="shrink-0"
          >
            <Plus className="size-4" />
            Add
          </Button>
        </div>

        {/* Interactive Predefined Value Suggestions */}
        {activePreset && (
          <div className="rounded-lg border border-border/80 bg-card p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Quick add {activePreset.name.toLowerCase()} presets
              </span>
              {draftValues.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftValues([])}
                  disabled={disabled}
                  className="text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activePreset.values.map((item) => {
                const isAdded = draftValues.some(
                  (v) => v.toLowerCase() === item.label.toLowerCase(),
                );
                return (
                  <button
                    key={item.label}
                    type="button"
                    disabled={disabled}
                    onClick={() => togglePresetValue(item.label)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                      isAdded
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border bg-muted/40 text-foreground hover:bg-muted",
                    )}
                  >
                    {item.swatch !== undefined && (
                      <ColorSwatchDot swatch={item.swatch} />
                    )}
                    <span>{item.label}</span>
                    {isAdded && <Check className="size-3" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {optionError && (
        <p className="text-xs font-medium text-destructive">{optionError}</p>
      )}

      {/* Shopify-style Option Editor Footer */}
      <div className="flex items-center justify-between border-t border-border/60 pt-3">
        <div>
          {editingIndex !== null && editingIndex >= 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => deleteOption(editingIndex)}
              disabled={disabled}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              Delete
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={cancelOptionEdit}
            disabled={disabled}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={saveOptionEdit}
            disabled={disabled}
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Options Card (Shopify-style) */}
      {variantOptions.length === 0 && editingIndex === null ? (
        <Button
          type="button"
          variant="outline"
          className="w-full justify-center border-dashed py-5 text-primary"
          onClick={startNewOption}
          disabled={disabled}
        >
          <Plus className="size-4" />
          Add options like size or color
        </Button>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card divide-y divide-border">
          {variantOptions.map((option, index) => {
            if (editingIndex === index) {
              return (
                <React.Fragment key={`edit-${index}`}>
                  {renderOptionEditor()}
                </React.Fragment>
              );
            }

            return (
              <div
                key={`${option.name}-${index}`}
                draggable={!disabled && editingIndex === null}
                onDragStart={() => setDraggedOptIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleOptionDrop(index)}
                onDragEnd={() => setDraggedOptIndex(null)}
                onClick={() => {
                  if (editingIndex === null) startEditOption(index);
                }}
                className={cn(
                  "flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30 cursor-pointer",
                  draggedOptIndex === index && "opacity-50",
                )}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    onClick={(e) => e.stopPropagation()}
                    className="mt-0.5 cursor-grab text-muted-foreground active:cursor-grabbing"
                    title="Drag to reorder"
                  >
                    <GripVertical className="size-4" />
                  </span>
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {option.name}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {option.values.map((val) => {
                        const swatch = getVariantValueSwatch(option.name, val);
                        return (
                          <Badge
                            key={val}
                            variant="info"
                            className="gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-medium"
                          >
                            {swatch !== undefined && (
                              <ColorSwatchDot swatch={swatch} />
                            )}
                            {val}
                          </Badge>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => startEditOption(index)}
                    disabled={disabled}
                    tooltip="Edit option"
                    aria-label={`Edit ${option.name}`}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => deleteOption(index)}
                    disabled={disabled}
                    tooltip="Remove option"
                    aria-label={`Remove ${option.name}`}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}

          {editingIndex === -1 && renderOptionEditor()}

          {editingIndex === null && (
            <div className="flex items-center justify-between bg-muted/20 px-4 py-2.5">
              {variantOptions.length < MAX_VARIANT_OPTIONS ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2 text-primary"
                  onClick={() => startNewOption()}
                  disabled={disabled}
                >
                  <Plus className="size-4" />
                  Add another option
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Maximum {MAX_VARIANT_OPTIONS} variant options reached
                </span>
              )}
              <span className="text-xs text-muted-foreground tabular-nums">
                {variantOptions.length}/{MAX_VARIANT_OPTIONS} options
              </span>
            </div>
          )}
        </div>
      )}

      {/* Group By + Search/Filter Toolbar + Shopify Variants Table */}
      {variants.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {variantOptions.length > 1 ? (
                <>
                  <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                    Group by
                  </span>
                  <Select
                    value={effectiveGroupBy}
                    onChange={(val) => {
                      setGroupBy(val);
                      setCollapsedGroups({});
                    }}
                    options={variantOptions.map((o) => ({
                      key: o.name,
                      value: o.name,
                    }))}
                    disabled={disabled}
                    className="w-36"
                  />
                </>
              ) : (
                <span className="text-xs font-medium text-muted-foreground">
                  {variants.length} variant{variants.length === 1 ? "" : "s"}
                </span>
              )}
            </div>

            <Button
              type="button"
              variant={showFilters || searchFilter || stockFilter !== "all" ? "secondary" : "outline"}
              size="sm"
              onClick={() => setShowFilters((p) => !p)}
              className="gap-1.5"
              tooltip="Search and filter variants"
            >
              <Search className="size-3.5" />
              <ListFilter className="size-3.5" />
            </Button>
          </div>

          {showFilters && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/20 p-2.5">
              <div className="min-w-48 flex-1">
                <SearchInput
                  placeholder="Search by variant name or SKU..."
                  value={searchFilter}
                  onValueChange={setSearchFilter}
                />
              </div>
              <div className="w-full sm:w-40">
                <Select
                  value={stockFilter}
                  onChange={(val) =>
                    setStockFilter(val as "all" | "in_stock" | "out_of_stock")
                  }
                  options={VARIANT_STOCK_FILTER_OPTIONS}
                  icon={<ListFilter className="size-4" />}
                />
              </div>
            </div>
          )}

          {/* Shopify-style Bulk Action Bar */}
          {selectedKeys.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
              <div className="flex items-center gap-2">
                <Badge variant="primary">{selectedKeys.size} selected</Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setSelectedKeys(new Set())}
                >
                  Clear
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Bulk Edit Price */}
                <Popover open={bulkPriceOpen} onOpenChange={setBulkPriceOpen}>
                  <PopoverTrigger
                    render={
                      <Button type="button" variant="outline" size="xs" disabled={disabled}>
                        Edit prices
                      </Button>
                    }
                  />
                  <PopoverContent align="end" className="w-60 space-y-2.5 p-3">
                    <p className="text-xs font-medium">
                      Set price for {selectedKeys.size} variant
                      {selectedKeys.size === 1 ? "" : "s"}
                    </p>
                    <PriceInput
                      placeholder="0.00"
                      value={bulkPriceInput}
                      onValueChange={setBulkPriceInput}
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setBulkPriceOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => {
                          const parsed = parseFloat(bulkPriceInput);
                          if (!isNaN(parsed) && parsed >= 0) {
                            updateVariantsByKeys(Array.from(selectedKeys), {
                              price: parsed,
                            });
                          }
                          setBulkPriceInput("");
                          setBulkPriceOpen(false);
                        }}
                      >
                        Apply
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Bulk Edit Stock */}
                <Popover open={bulkStockOpen} onOpenChange={setBulkStockOpen}>
                  <PopoverTrigger
                    render={
                      <Button type="button" variant="outline" size="xs" disabled={disabled}>
                        Edit available
                      </Button>
                    }
                  />
                  <PopoverContent align="end" className="w-60 space-y-2.5 p-3">
                    <p className="text-xs font-medium">
                      Set available stock for {selectedKeys.size} variant
                      {selectedKeys.size === 1 ? "" : "s"}
                    </p>
                    <Input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={bulkStockInput}
                      onValueChange={setBulkStockInput}
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setBulkStockOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => {
                          const parsed = parseFloat(bulkStockInput);
                          if (!isNaN(parsed) && parsed >= 0) {
                            updateVariantsByKeys(Array.from(selectedKeys), {
                              stock: parsed,
                            });
                          }
                          setBulkStockInput("");
                          setBulkStockOpen(false);
                        }}
                      >
                        Apply
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Bulk Set Image */}
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={disabled}
                  onClick={() =>
                    setImagePickerTarget({
                      keys: Array.from(selectedKeys),
                      currentImage: null,
                    })
                  }
                >
                  Set image
                </Button>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-10 px-3">
                    <div className="flex items-center justify-center">
                      <Checkbox
                        checked={allVisibleSelected}
                        indeterminate={someVisibleSelected}
                        onCheckedChange={(checked) =>
                          toggleKeysSelection(visibleKeys, Boolean(checked))
                        }
                        aria-label="Select all variants"
                      />
                    </div>
                  </TableHead>
                  <TableHead className="w-[46%]">Variant</TableHead>
                  <TableHead className="w-[26%]">Price</TableHead>
                  <TableHead className="w-[20%]">Available</TableHead>
                  {groupedVariants && (
                    <TableHead className="w-10 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={toggleAllGroupsCollapsed}
                        tooltip={
                          allGroupsCollapsed ? "Expand all" : "Collapse all"
                        }
                        aria-label={
                          allGroupsCollapsed ? "Expand all" : "Collapse all"
                        }
                      >
                        {allGroupsCollapsed ? (
                          <ChevronDown className="size-4" />
                        ) : (
                          <ChevronUp className="size-4" />
                        )}
                      </Button>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {groupedVariants
                  ? groupedVariants.map(([groupValue, groupItems]) => {
                      const isCollapsed = Boolean(collapsedGroups[groupValue]);
                      const groupKeys = groupItems.map(getVariantRowKey);
                      const groupSelectedCount = groupKeys.filter((k) =>
                        selectedKeys.has(k),
                      ).length;
                      const groupAllSelected =
                        groupKeys.length > 0 &&
                        groupSelectedCount === groupKeys.length;
                      const groupSomeSelected =
                        groupSelectedCount > 0 &&
                        groupSelectedCount < groupKeys.length;

                      const firstPrice = groupItems[0]?.price ?? 0;
                      const allSamePrice = groupItems.every(
                        (item) => item.price === firstPrice,
                      );
                      const groupStock = groupItems.reduce(
                        (sum, item) => sum + (item.stock || 0),
                        0,
                      );
                      const groupImg = groupItems.find(
                        (item) => item.imageUrl,
                      );
                      const groupSwatch = getVariantValueSwatch(
                        effectiveGroupBy,
                        groupValue,
                      );

                      return (
                        <React.Fragment key={`group-${groupValue}`}>
                          {/* Group Parent Row */}
                          <TableRow className="bg-muted/15 hover:bg-muted/25">
                            <TableCell className="px-3">
                              <div className="flex items-center justify-center">
                                <Checkbox
                                  checked={groupAllSelected}
                                  indeterminate={groupSomeSelected}
                                  onCheckedChange={(checked) =>
                                    toggleKeysSelection(
                                      groupKeys,
                                      Boolean(checked),
                                    )
                                  }
                                  aria-label={`Select all ${groupValue} variants`}
                                />
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <VariantThumbnail
                                  imageUrl={groupImg?.imageUrl}
                                  disabled={disabled}
                                  onPick={() =>
                                    setImagePickerTarget({
                                      keys: groupKeys,
                                      currentImage:
                                        groupImg?.imageId && groupImg?.imageUrl
                                          ? {
                                              imageId: groupImg.imageId,
                                              url: groupImg.imageUrl,
                                              name: groupValue,
                                            }
                                          : null,
                                    })
                                  }
                                  onClear={
                                    groupImg
                                      ? () =>
                                          updateVariantsByKeys(groupKeys, {
                                            imageId: null,
                                            imageUrl: null,
                                          })
                                      : undefined
                                  }
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="truncate font-medium text-foreground">
                                      {groupValue}
                                    </p>
                                    {groupSwatch !== undefined && (
                                      <ColorSwatchDot swatch={groupSwatch} />
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    {groupItems.length} variant
                                    {groupItems.length === 1 ? "" : "s"}
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <VariantNumericInput
                                isPrice
                                placeholder={allSamePrice ? "0.00" : "Mixed"}
                                value={allSamePrice ? firstPrice : null}
                                onCommit={(val) =>
                                  updateVariantsByKeys(groupKeys, {
                                    price: val,
                                  })
                                }
                                disabled={disabled}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={String(groupStock)}
                                disabled
                                className="tabular-nums"
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() =>
                                  setCollapsedGroups((prev) => ({
                                    ...prev,
                                    [groupValue]: !isCollapsed,
                                  }))
                                }
                                aria-label={
                                  isCollapsed
                                    ? `Expand ${groupValue}`
                                    : `Collapse ${groupValue}`
                                }
                              >
                                {isCollapsed ? (
                                  <ChevronDown className="size-4" />
                                ) : (
                                  <ChevronUp className="size-4" />
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>

                          {/* Group Child Rows */}
                          {!isCollapsed &&
                            groupItems.map((variant, childIdx) => {
                              const rowKey = getVariantRowKey(variant);
                              const childLabel = variantOptions
                                .filter((o) => o.name !== effectiveGroupBy)
                                .map((o) => variant.options[o.name])
                                .filter(Boolean)
                                .join(" / ");

                              return (
                                <VariantRow
                                  key={rowKey}
                                  variant={variant}
                                  label={childLabel || variant.title}
                                  selected={selectedKeys.has(rowKey)}
                                  onToggleSelect={(checked) =>
                                    toggleKeysSelection([rowKey], checked)
                                  }
                                  indented
                                  isLastChild={
                                    childIdx === groupItems.length - 1
                                  }
                                  showExtraCol
                                  disabled={disabled}
                                  onUpdate={(patch) =>
                                    updateVariantsByKeys([rowKey], patch)
                                  }
                                  onPickImage={() =>
                                    setImagePickerTarget({
                                      keys: [rowKey],
                                      currentImage:
                                        variant.imageId && variant.imageUrl
                                          ? {
                                              imageId: variant.imageId,
                                              url: variant.imageUrl,
                                              name: variant.title,
                                            }
                                          : null,
                                    })
                                  }
                                />
                              );
                            })}
                        </React.Fragment>
                      );
                    })
                  : filteredVariants.map((variant) => {
                      const rowKey = getVariantRowKey(variant);
                      const singleOptionName = variantOptions[0]?.name ?? "";
                      const swatch = getVariantValueSwatch(
                        singleOptionName,
                        variant.title,
                      );
                      return (
                        <VariantRow
                          key={rowKey}
                          variant={variant}
                          label={variant.title}
                          swatch={swatch}
                          selected={selectedKeys.has(rowKey)}
                          onToggleSelect={(checked) =>
                            toggleKeysSelection([rowKey], checked)
                          }
                          disabled={disabled}
                          onUpdate={(patch) =>
                            updateVariantsByKeys([rowKey], patch)
                          }
                          onPickImage={() =>
                            setImagePickerTarget({
                              keys: [rowKey],
                              currentImage:
                                variant.imageId && variant.imageUrl
                                  ? {
                                      imageId: variant.imageId,
                                      url: variant.imageUrl,
                                      name: variant.title,
                                    }
                                  : null,
                            })
                          }
                        />
                      );
                    })}

                {filteredVariants.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={groupedVariants ? 5 : 4}
                      className="py-6 text-center text-sm text-muted-foreground"
                    >
                      No variants match the current filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
              <span>
                {variants.length} total variant
                {variants.length === 1 ? "" : "s"}
              </span>
              <span className="tabular-nums">
                {trackInventory
                  ? `Total inventory: ${totalVariantStock} ${baseUnitLabel} available`
                  : `Combined variant stock: ${totalVariantStock} ${baseUnitLabel} (enable Track quantity to track)`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Single Image Picker Modal */}
      <GalleryModal
        open={Boolean(imagePickerTarget)}
        onClose={() => setImagePickerTarget(null)}
        onSelect={handleImageConfirm}
        multiSelect={false}
        selectedImages={
          imagePickerTarget?.currentImage
            ? [imagePickerTarget.currentImage]
            : []
        }
      />
    </div>
  );
};

function ColorSwatchDot({ swatch }: { swatch: string }) {
  return (
    <span
      className="inline-block size-3 shrink-0 rounded-full border border-border"
      style={{
        backgroundColor: swatch === "transparent" ? undefined : swatch,
        backgroundImage:
          swatch === "transparent"
            ? "linear-gradient(135deg, transparent 45%, currentColor 45%, currentColor 55%, transparent 55%)"
            : undefined,
      }}
      aria-hidden
    />
  );
}

function VariantThumbnail({
  imageUrl,
  size = "md",
  disabled,
  onPick,
  onClear,
}: {
  imageUrl?: string | null;
  size?: "sm" | "md";
  disabled?: boolean;
  onPick: () => void;
  onClear?: () => void;
}) {
  const dim = size === "sm" ? "size-9" : "size-10";

  return (
    <div className="relative shrink-0 group">
      <button
        type="button"
        onClick={onPick}
        disabled={disabled}
        title={imageUrl ? "Change variant image" : "Add variant image"}
        className={cn(
          dim,
          "flex items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/40 text-primary transition-colors hover:border-primary/50 hover:bg-muted",
        )}
      >
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt="Variant"
            className="size-full object-cover"
          />
        ) : (
          <ImagePlus className="size-4" />
        )}
      </button>
      {imageUrl && onClear && !disabled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          title="Remove image"
          className="absolute -top-1.5 -right-1.5 hidden size-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-sm group-hover:flex"
        >
          <X className="size-2.5" />
        </button>
      )}
    </div>
  );
}

function VariantRow({
  variant,
  label,
  swatch,
  selected,
  onToggleSelect,
  indented = false,
  isLastChild = false,
  showExtraCol = false,
  disabled = false,
  onUpdate,
  onPickImage,
}: {
  variant: ProductVariantType;
  label: string;
  swatch?: string;
  selected: boolean;
  onToggleSelect: (checked: boolean) => void;
  indented?: boolean;
  isLastChild?: boolean;
  showExtraCol?: boolean;
  disabled?: boolean;
  onUpdate: (patch: Partial<ProductVariantType>) => void;
  onPickImage: () => void;
}) {
  const [skuOpen, setSkuOpen] = useState(false);
  const [skuDraft, setSkuDraft] = useState(variant.sku ?? "");

  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      <TableCell className="px-3">
        <div
          className={cn(
            "relative flex items-center justify-center",
            indented && "pl-4",
          )}
        >
          {indented && (
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute left-1 top-0 w-2.5 border-l border-border",
                isLastChild ? "h-1/2" : "h-full",
              )}
            >
              <span className="absolute bottom-0 left-0 w-2.5 border-b border-border" />
            </span>
          )}
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) => onToggleSelect(Boolean(checked))}
            aria-label={`Select ${variant.title}`}
          />
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-3">
          <VariantThumbnail
            imageUrl={variant.imageUrl}
            size="sm"
            disabled={disabled}
            onPick={onPickImage}
            onClear={
              variant.imageId
                ? () => onUpdate({ imageId: null, imageUrl: null })
                : undefined
            }
          />
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5">
              {swatch !== undefined && <ColorSwatchDot swatch={swatch} />}
              <span className="truncate font-medium text-foreground">
                {label}
              </span>
            </div>

            <Popover
              open={skuOpen}
              onOpenChange={(open) => {
                setSkuOpen(open);
                if (open) setSkuDraft(variant.sku ?? "");
              }}
            >
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    disabled={disabled}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-primary"
                  >
                    <Tag className="size-2.5" />
                    {variant.sku ? `SKU: ${variant.sku}` : "Add SKU"}
                  </button>
                }
              />
              <PopoverContent align="start" className="w-60 space-y-2 p-3">
                <p className="text-xs font-medium">Variant SKU (optional)</p>
                <Input
                  placeholder="e.g. MUG-CLR-CNV"
                  value={skuDraft}
                  onValueChange={setSkuDraft}
                  className="font-mono"
                />
                <div className="flex justify-end gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setSkuOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => {
                      onUpdate({ sku: skuDraft.trim() || null });
                      setSkuOpen(false);
                    }}
                  >
                    Save
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <VariantNumericInput
          isPrice
          placeholder="0.00"
          value={variant.price ?? 0}
          onCommit={(val) => onUpdate({ price: val })}
          disabled={disabled}
        />
      </TableCell>
      <TableCell>
        <VariantNumericInput
          placeholder="0"
          value={variant.stock ?? 0}
          onCommit={(val) => onUpdate({ stock: val })}
          disabled={disabled}
        />
      </TableCell>
      {showExtraCol && <TableCell />}
    </TableRow>
  );
}

function VariantNumericInput({
  value,
  onCommit,
  isPrice = false,
  placeholder,
  disabled,
}: {
  value: number | null;
  onCommit: (val: number) => void;
  isPrice?: boolean;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [local, setLocal] = useState(value === null ? "" : String(value));

  React.useEffect(() => {
    setLocal((prev) => {
      if (value === null) return "";
      const parsedPrev = parseFloat(prev);
      if (!isNaN(parsedPrev) && parsedPrev === value) return prev;
      return String(value);
    });
  }, [value]);

  const handleChange = (raw: string) => {
    setLocal(raw);
    const parsed = parseFloat(raw);
    if (!isNaN(parsed) && parsed >= 0) {
      onCommit(parsed);
    } else if (raw === "") {
      onCommit(0);
    }
  };

  if (isPrice) {
    return (
      <PriceInput
        placeholder={placeholder}
        value={local}
        onValueChange={handleChange}
        disabled={disabled}
      />
    );
  }

  return (
    <Input
      type="number"
      min={0}
      placeholder={placeholder}
      value={local}
      onValueChange={handleChange}
      disabled={disabled}
      className="tabular-nums"
    />
  );
}
