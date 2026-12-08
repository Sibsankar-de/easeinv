"use client";

import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { CategorySelector } from "./CategorySelector";
import { StockUnitInput } from "@/components/ui/stock-unit-input";
import { PriceBreakdownInput } from "./PriceBreakdownInput";
import { Button } from "@/components/ui/button";
import { CloudCheck, History, Image as ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  PricePerQuantityType,
  ProductDto,
  ProductImageType,
  UnitGroupType,
} from "@/types/dto/productDto";
import { useDispatch, useSelector } from "react-redux";
import {
  addNewProductThunk,
  getProductDetailsThunk,
  selectInventoryState,
  updateProductThunk,
  invalidateProductPages,
} from "@/store/features/inventorySlice";
import { useParams } from "next/navigation";
import { useAppRouter as useRouter } from "@/hooks/useAppRouter";
import { toast } from "@/utils/toast";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { StockInput } from "@/components/ui/stock-input";
import { Separator } from "@/components/ui/separator";
import { CategoryDto } from "@/types/dto/categoryDto";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { FormSkeleton } from "@/components/ui/skeleton";
import { useNavContext } from "@/contexts/NavContext";
import { NavActionButton } from "../navbar/Navbar";
import descriptiveTooltip from "@/constants/descriptiveTooltip";
import { ProductImageSection } from "./ProductImageSection";
import { UnitGroupsSection } from "./UnitGroupsSection";
import { SelectOptionType } from "@/types/SelectType";
import { convertUnit } from "@/utils/conversion";
import { unitMap } from "@/constants/UnitMaps";
import { formatDateStr } from "@/utils/formatDate";
import { PriceInput } from "@/components/ui/price-input";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import {
  FormActions,
  FormField,
  FormLayout,
  FormSection,
  FormSwitch,
  SummaryRow,
} from "@/components/ui/form-layout";
import { AppDispatch } from "@/store/store";

interface ProductFormData {
  name: string;
  sku: string;
  gtin: string;
  description: string;
  categoryIds: string[];
  buyingPricePerQuantity: number;
  mrp?: number;
  stockUnit: string;
  totalStock: number;
  trackInventory: boolean;
  alertThreshold: number;
  emailAlert: boolean;
  pricePerQuantity: PricePerQuantityType[];
  imageIds: string[];
  unitGroups: UnitGroupType[];
  lastStockAddedAt?: Date | string | null;
  lastStockAmount?: number | null;
}

export const ProductForm = ({ formFor }: { formFor: string }) => {
  const router = useRouter();
  const params = useParams();
  const storeId = params?.store_id as string;
  const productId = params?.product_id as string;
  const dispatch = useDispatch<AppDispatch>();
  const { getStatus, createStatus, updateStatus } =
    useSelector(selectInventoryState);
  const {
    data: { storeSettings, currencySymbol },
  } = useSelector(selectCurrentStoreState);
  const { navigate } = useStoreNavigation();
  const { setActionButtons } = useNavContext();

  // Data state (Numeric values for backend)
  const [formData, setFormData] = useState<ProductFormData>({
    name: "",
    sku: "",
    gtin: "",
    description: "",
    categoryIds: [],
    buyingPricePerQuantity: 0,
    mrp: undefined,
    stockUnit: unitMap[0].key,
    totalStock: 0,
    trackInventory: false,
    alertThreshold: 0,
    emailAlert: false,
    pricePerQuantity: [],
    imageIds: [],
    unitGroups: [],
  });

  const [selectedImages, setSelectedImages] = useState<ProductImageType[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<CategoryDto[]>(
    [],
  );

  // UI State (String values for Inputs)
  const [localInputs, setLocalInputs] = useState({
    buyingPricePerQuantity: "",
    mrp: "",
    totalStock: "",
    alertThreshold: "",
  });

  useEffect(() => {
    if (formFor === "edit" && productId) {
      dispatch(getProductDetailsThunk({ productId, storeId }))
        .unwrap()
        .then((product: ProductDto) => {
          const cats = product.categories || [];
          setFormData({
            name: product.name,
            sku: product.sku,
            gtin: product.gtin || "",
            description: product.description || "",
            categoryIds: cats.map((c) => c.id),
            buyingPricePerQuantity: product.buyingPricePerQuantity,
            mrp: product.mrp ?? undefined,
            stockUnit: product.stockUnit,
            totalStock: product.totalStock ?? 0,
            trackInventory: Boolean(product.trackInventory),
            alertThreshold: product.alertThreshold ?? 0,
            emailAlert: Boolean(product.emailAlert),
            pricePerQuantity: product.pricePerQuantity || [],
            imageIds:
              product.images?.map(
                (img: ProductImageType) => img.id || img.imageId,
              ) || [],
            unitGroups: product.unitGroups || [],
            lastStockAddedAt: product.lastStockAddedAt ?? null,
            lastStockAmount: product.lastStockAmount,
          });
          setSelectedImages(product.images || []);
          setSelectedCategories(cats);

          setLocalInputs({
            buyingPricePerQuantity:
              product.buyingPricePerQuantity !== undefined
                ? String(product.buyingPricePerQuantity)
                : "",
            mrp:
              product.mrp !== undefined && product.mrp !== null
                ? String(product.mrp)
                : "",
            totalStock:
              product.totalStock !== undefined
                ? String(product.totalStock)
                : "",
            alertThreshold:
              product.alertThreshold !== undefined
                ? String(product.alertThreshold)
                : "",
          });
        });
    }
  }, [productId, formFor, storeId, dispatch]);

  function handleFormData<K extends keyof ProductFormData>(
    key: K,
    value: ProductFormData[K],
  ) {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  const handleSelectedImageChange = (images: ProductImageType[]) => {
    setSelectedImages(images);
    handleFormData(
      "imageIds",
      images.map((img) => img.imageId),
    );
  };

  const handleSelectedCategoryChange = (categories: CategoryDto[]) => {
    setSelectedCategories(categories);
    handleFormData(
      "categoryIds",
      categories.map((c) => c.id),
    );
  };

  const handleNumberChange = (
    key: keyof typeof localInputs,
    rawValue: string,
  ) => {
    setLocalInputs((prev) => ({
      ...prev,
      [key]: rawValue,
    }));

    const numValue = parseFloat(rawValue);
    const safeValue = isNaN(numValue)
      ? key === "mrp"
        ? undefined
        : 0
      : numValue;

    setFormData((prev) => ({
      ...prev,
      [key]: safeValue,
    }));
  };

  const handleCreateProduct = async () => {
    if (!formData || !storeId) return;
    await dispatch(addNewProductThunk({ ...formData, storeId }))
      .unwrap()
      .then(() => {
        toast.success("Product created");
        dispatch(invalidateProductPages());
        navigate(`/inventory`);
      });
  };

  const handleUpdateProduct = async () => {
    if (!formData || !storeId) return;
    await dispatch(updateProductThunk({ ...formData, productId, storeId }))
      .unwrap()
      .then(() => {
        toast.success("Product saved.");
        dispatch(invalidateProductPages());
      });
  };

  const handleSaveProduct = () => {
    if (formFor === "create") handleCreateProduct();
    else handleUpdateProduct();
  };

  const groupUnitOptions: SelectOptionType[] = [
    ...formData.unitGroups.map((ug: UnitGroupType) => ({
      key: ug.unit,
      value: convertUnit(ug.unit, storeSettings.customUnits),
    })),
    {
      key: formData.stockUnit,
      value: convertUnit(formData.stockUnit, storeSettings.customUnits),
    },
  ];

  const isSubmitting = createStatus === "loading" || updateStatus === "loading";
  const isLoading =
    getStatus === "loading" ||
    createStatus === "loading" ||
    updateStatus === "loading";

  useEffect(() => {
    setActionButtons(
      <NavActionButton
        onClick={handleSaveProduct}
        disabled={isSubmitting || isLoading}
        loading={isSubmitting}
      >
        <CloudCheck size={17} />
        Save Product
      </NavActionButton>,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setActionButtons, isLoading, isSubmitting, formData]);

  /* ---------------------------- live summary ---------------------------- */
  const baseUnitLabel = convertUnit(formData.stockUnit, storeSettings.customUnits);
  const sellingPrices = formData.pricePerQuantity.map((p) => p.price);
  const minPrice = sellingPrices.length ? Math.min(...sellingPrices) : null;
  const maxPrice = sellingPrices.length ? Math.max(...sellingPrices) : null;
  const margins = formData.pricePerQuantity
    .map((p) => p.profitMargin)
    .filter((m) => typeof m === "number" && !isNaN(m));
  const avgMargin = margins.length
    ? margins.reduce((a, b) => a + b, 0) / margins.length
    : null;
  const money = (v?: number | null) =>
    v === null || v === undefined ? "—" : `${currencySymbol}${v.toLocaleString()}`;

  const stockStatus: { label: string; variant: BadgeVariant } = !formData.trackInventory
    ? { label: "Not tracked", variant: "secondary" }
    : formData.totalStock <= 0
      ? { label: "Out of stock", variant: "danger" }
      : formData.alertThreshold > 0 && formData.totalStock <= formData.alertThreshold
        ? { label: "Low stock", variant: "warning" }
        : { label: "In stock", variant: "success" };

  const coverImage = selectedImages[0]?.url;

  if (getStatus === "loading") {
    return (
      <FormLayout aside={<FormSkeleton rows={3} />}>
        <FormSkeleton rows={6} />
      </FormLayout>
    );
  }

  const aside = (
    <>
      {/* Live product preview */}
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex h-40 items-center justify-center border-b bg-muted/50">
          {coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverImage} alt={formData.name || "Product image"} className="size-full object-contain" />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
              <ImageIcon className="size-8" />
              <span className="text-xs">No image yet</span>
            </div>
          )}
        </div>
        <div className="space-y-4 p-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={stockStatus.variant}>{stockStatus.label}</Badge>
              {formData.categoryIds.length > 0 && (
                <Badge variant="outline">
                  {formData.categoryIds.length} categor
                  {formData.categoryIds.length === 1 ? "y" : "ies"}
                </Badge>
              )}
            </div>
            <p className="truncate text-base font-semibold">
              {formData.name || "Untitled product"}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {formData.sku ? `SKU ${formData.sku}` : "No SKU"}
              {formData.gtin && ` · ${formData.gtin}`}
            </p>
          </div>
          <Separator />
          <div className="space-y-2.5">
            <SummaryRow label="Buying price" value={`${money(formData.buyingPricePerQuantity)} / ${baseUnitLabel}`} />
            <SummaryRow label="MRP" value={money(formData.mrp)} />
            <SummaryRow
              label="Selling price"
              value={
                minPrice === null
                  ? "Not set"
                  : minPrice === maxPrice
                    ? money(minPrice)
                    : `${money(minPrice)} – ${money(maxPrice)}`
              }
            />
            <SummaryRow
              label="Avg. margin"
              value={
                avgMargin === null ? (
                  "—"
                ) : (
                  <span className={avgMargin < 0 ? "text-destructive" : "text-success"}>
                    {avgMargin.toFixed(1)}%
                  </span>
                )
              }
            />
            {formData.trackInventory && (
              <SummaryRow
                label="Available"
                value={`${formData.totalStock} ${baseUnitLabel}`}
              />
            )}
          </div>
        </div>
      </Card>

      {/* Organisation */}
      <FormSection
        title="Organization"
        description="Group the product for search, reports and coupons."
      >
        <FormField label="Categories">
          <CategorySelector
            value={selectedCategories}
            onChange={handleSelectedCategoryChange}
          />
        </FormField>
      </FormSection>

      {/* Stock activity (edit only) */}
      {formFor === "edit" && formData.lastStockAddedAt && (
        <FormSection title="Stock activity">
          <div className="flex items-start gap-3 text-sm">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <History className="size-4" />
            </span>
            <div>
              <p className="font-medium">
                +{formData.lastStockAmount} {baseUnitLabel} added
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateStr(formData.lastStockAddedAt).dateStr} at{" "}
                {formatDateStr(formData.lastStockAddedAt).timeStr}
              </p>
            </div>
          </div>
        </FormSection>
      )}
    </>
  );

  return (
    <FormLayout aside={aside}>
      {/* Details */}
      <FormSection title="Product details">
        <FormField label="Name" htmlFor="name" required>
          <Input
            placeholder="e.g. Ceramic coffee mug"
            id="name"
            value={formData.name}
            onValueChange={(e) => handleFormData("name", e)}
            disabled={isLoading}
          />
        </FormField>
        <FormField label="Description" htmlFor="description">
          <RichTextEditor
            id="description"
            placeholder="Describe the product — material, size, usage…"
            value={formData.description}
            onChange={(md) => handleFormData("description", md)}
            disabled={isLoading}
          />
        </FormField>
      </FormSection>

      {/* Media */}
      <FormSection title="Media" info={descriptiveTooltip.PRODUCT_IMAGE}>
        <ProductImageSection
          selectedImages={selectedImages}
          onImageChange={handleSelectedImageChange}
          storeId={storeId}
          productId={productId as string}
          rearrangeAllowed={formFor === "edit"}
        />
      </FormSection>

      {/* Pricing */}
      <FormSection
        title="Pricing"
        description="Cost and base unit used to calculate margins and stock."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormField label="Buying price" htmlFor="price" required hint={`Per 1 ${baseUnitLabel}`}>
            <PriceInput
              placeholder="0.00"
              id="price"
              value={localInputs.buyingPricePerQuantity}
              onValueChange={(e) => handleNumberChange("buyingPricePerQuantity", e)}
              disabled={isLoading}
            />
          </FormField>
          <FormField label="MRP" htmlFor="mrp" hint="Maximum retail price (optional)">
            <PriceInput
              placeholder="0.00"
              id="mrp"
              value={localInputs.mrp}
              onValueChange={(e) => handleNumberChange("mrp", e)}
              disabled={isLoading}
            />
          </FormField>
          <FormField label="Base unit" htmlFor="stock-unit" required hint="Unit stock is counted in">
            <StockUnitInput
              id="stock-unit"
              value={formData.stockUnit}
              onChange={(e) => handleFormData("stockUnit", e)}
              disabled={isLoading}
            />
          </FormField>
        </div>
      </FormSection>

      {/* Selling prices */}
      <FormSection
        title="Selling prices"
        description="Price per quantity — add tiers for bulk or pack pricing."
        info={descriptiveTooltip.PRICE_PER_QUANTITY}
      >
        <PriceBreakdownInput
          value={formData.pricePerQuantity}
          onChange={(e) => handleFormData("pricePerQuantity", e)}
          baseUnit={formData.stockUnit}
          buyingPricePerItem={formData.buyingPricePerQuantity}
          unitOptions={groupUnitOptions}
          unitGroups={formData.unitGroups}
        />
      </FormSection>

      {/* Inventory */}
      <FormSection title="Inventory">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField label="SKU (Stock keeping unit)" htmlFor="sku" required>
            <Input
              placeholder="e.g. MUG-CER-001"
              id="sku"
              value={formData.sku}
              onValueChange={(e) => handleFormData("sku", e)}
              disabled={isLoading}
              className="font-mono"
            />
          </FormField>
          <FormField label="Barcode (GTIN, UPC, EAN)" htmlFor="gtin">
            <Input
              placeholder="e.g. 8901234567890"
              id="gtin"
              value={formData.gtin}
              onValueChange={(e) => handleFormData("gtin", e)}
              disabled={isLoading}
              className="font-mono"
            />
          </FormField>
        </div>

        <Separator />

        <FormSwitch
          id="enable-tracking"
          title="Track quantity"
          description="Track stock levels and get low-stock notifications."
          info={descriptiveTooltip.STOCK_TRACKING}
          checked={formData.trackInventory}
          onCheckedChange={(e) => {
            handleFormData("trackInventory", e);
            if (
              e &&
              (!formData.alertThreshold || formData.alertThreshold === 0) &&
              formData.totalStock > 0
            ) {
              const defaultThreshold =
                Math.round(formData.totalStock * 0.1 * 100) / 100;
              handleFormData("alertThreshold", defaultThreshold);
              setLocalInputs((prev) => ({
                ...prev,
                alertThreshold: String(defaultThreshold),
              }));
            }
          }}
          disabled={isLoading}
        />

        {formData.trackInventory && (
          <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                label="Quantity"
                htmlFor="stock"
                required
                hint={
                  formData.lastStockAddedAt
                    ? `Last update: ${formData.lastStockAmount} ${baseUnitLabel} on ${formatDateStr(formData.lastStockAddedAt).dateStr}`
                    : undefined
                }
              >
                <StockInput
                  type="number"
                  id="stock"
                  placeholder="0"
                  value={localInputs.totalStock}
                  unit={formData.stockUnit}
                  onValueChange={(e) => handleNumberChange("totalStock", e)}
                  disabled={isLoading}
                />
              </FormField>
              <FormField label="Low stock alert at" htmlFor="alert-threshold">
                <StockInput
                  type="number"
                  id="alert-threshold"
                  placeholder="0"
                  value={localInputs.alertThreshold}
                  unit={formData.stockUnit}
                  onValueChange={(e) => {
                    handleNumberChange("alertThreshold", e);
                    if (formFor === "create") {
                      const num = parseFloat(e);
                      handleFormData("emailAlert", !isNaN(num) && num > 0);
                    }
                  }}
                  disabled={isLoading}
                />
              </FormField>
            </div>
            <FormSwitch
              id="email-alert"
              title="Email alerts"
              description="Email me when stock falls below the alert threshold."
              info={descriptiveTooltip.EMAIL_ALERT}
              checked={formData.emailAlert}
              onCheckedChange={(e) => handleFormData("emailAlert", e)}
              disabled={isLoading}
            />
          </div>
        )}
      </FormSection>

      {/* Unit groups */}
      <FormSection
        title="Unit groups"
        description="Optional pack sizes, e.g. 1 box = 12 pcs."
        info={descriptiveTooltip.UNIT_GROUPS}
      >
        <UnitGroupsSection
          baseUnit={formData.stockUnit}
          value={formData.unitGroups}
          onChange={(groups) => handleFormData("unitGroups", groups)}
          disabled={isLoading}
        />
      </FormSection>

      <FormActions>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button
          type="button"
          onClick={handleSaveProduct}
          disabled={isLoading}
          loading={isSubmitting}
        >
          <CloudCheck />
          {formFor === "create" ? "Create product" : "Save changes"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};
