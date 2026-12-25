"use client";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { CategorySelector } from "./CategorySelector";
import { CollectionSelector } from "./CollectionSelector";
import { StockUnitInput } from "@/components/ui/stock-unit-input";
import { PriceBreakdownInput } from "./PriceBreakdownInput";
import { Button } from "@/components/ui/button";
import {
  Check,
  CloudCheck,
  History,
  Image as ImageIcon,
  Pencil,
  ScanBarcode,
} from "lucide-react";
import { InputGroupButton } from "@/components/ui/input-group";
import { useEffect, useState } from "react";
import {
  BarcodeType,
  PricePerQuantityType,
  ProductDto,
  ProductImageType,
  ProductSeoType,
  ProductShippingProfileType,
  ProductVariantType,
  UnitGroupType,
  VariantOptionType,
} from "@/types/dto/productDto";
import {
  BarcodeTypeOptions,
  BarcodeTypePlaceholderMap,
} from "@/constants/productConstants";
import { useDispatch, useSelector } from "react-redux";
import {
  addNewProductThunk,
  getProductDetailsThunk,
  selectInventoryState,
  syncProductCategoriesThunk,
  syncProductCollectionsThunk,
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
import { CollectionRefDto } from "@/types/dto/collectionDto";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { FormSkeleton } from "@/components/ui/skeleton";
import { useNavContext } from "@/contexts/NavContext";
import { NavActionButton } from "../navbar/Navbar";
import descriptiveTooltip from "@/constants/descriptiveTooltip";
import { ProductImageSection } from "./ProductImageSection";
import { ProductVariantsSection } from "./ProductVariantsSection";
import { UnitGroupsSection } from "./UnitGroupsSection";
import { BarcodePreviewModal } from "./BarcodePreviewModal";
import { ProductSeoSection, stripMarkdownForSeo } from "./ProductSeoSection";
import { ShippingProfileSelector } from "./ShippingProfileSelector";
import { slugify } from "@/utils/slugify";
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
  barcodeType: BarcodeType;
  shortDescription: string;
  description: string;
  categoryIds: string[];
  collectionIds: string[];
  buyingPricePerQuantity: number;
  mrp?: number;
  stockUnit: string;
  totalStock: number;
  trackInventory: boolean;
  alertThreshold: number;
  emailAlert: boolean;
  deliverToAllLocations: boolean;
  pricePerQuantity: PricePerQuantityType[];
  imageIds: string[];
  unitGroups: UnitGroupType[];
  variantOptions: VariantOptionType[];
  variants: ProductVariantType[];
  shippingProfileIds: string[];
  seo: ProductSeoType;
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
    barcodeType: BarcodeType.GTIN,
    shortDescription: "",
    description: "",
    categoryIds: [],
    collectionIds: [],
    buyingPricePerQuantity: 0,
    mrp: undefined,
    stockUnit: unitMap[0].key,
    totalStock: 0,
    trackInventory: false,
    alertThreshold: 0,
    emailAlert: false,
    deliverToAllLocations: false,
    pricePerQuantity: [],
    imageIds: [],
    unitGroups: [],
    variantOptions: [],
    variants: [],
    shippingProfileIds: [],
    seo: { title: "", description: "", keywords: [] },
  });

  const [selectedShippingProfiles, setSelectedShippingProfiles] = useState<
    ProductShippingProfileType[]
  >([]);

  const [seoTouched, setSeoTouched] = useState({
    title: false,
    description: false,
  });
  const [isSeoEditing, setIsSeoEditing] = useState(false);
  const [loadedProductMeta, setLoadedProductMeta] = useState({
    name: "",
    slug: "",
  });

  const [selectedImages, setSelectedImages] = useState<ProductImageType[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<CategoryDto[]>(
    [],
  );
  const [selectedCollections, setSelectedCollections] = useState<
    CollectionRefDto[]
  >([]);
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [defaultVariantStock, setDefaultVariantStock] = useState(0);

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
          const cols = product.collections || [];
          const defaultTitle = product.name.trim();
          const defaultDesc = (
            (product.shortDescription || "").trim() ||
            stripMarkdownForSeo(product.description)
          ).slice(0, 160);
          const savedSeo = product.seo;
          const resolvedSeo: ProductSeoType = {
            title: savedSeo?.title?.trim() || defaultTitle,
            description: savedSeo?.description?.trim() || defaultDesc,
            keywords: savedSeo?.keywords || [],
          };

          setLoadedProductMeta({
            name: product.name.trim(),
            slug: product.slug || slugify(product.name),
          });
          setFormData({
            name: product.name,
            sku: product.sku,
            gtin: product.gtin || "",
            barcodeType: product.barcodeType || BarcodeType.GTIN,
            shortDescription: product.shortDescription || "",
            description: product.description || "",
            categoryIds: cats.map((c) => c.id),
            collectionIds: cols.map((c) => c.id),
            buyingPricePerQuantity: product.buyingPricePerQuantity,
            mrp: product.mrp ?? undefined,
            stockUnit: product.stockUnit,
            totalStock: product.totalStock ?? 0,
            trackInventory: Boolean(product.trackInventory),
            alertThreshold: product.alertThreshold ?? 0,
            emailAlert: Boolean(product.emailAlert),
            deliverToAllLocations: Boolean(product.deliverToAllLocations),
            pricePerQuantity: product.pricePerQuantity || [],
            imageIds:
              product.images?.map(
                (img: ProductImageType) => img.id || img.imageId,
              ) || [],
            unitGroups: product.unitGroups || [],
            variantOptions: product.variantOptions || [],
            variants: product.variants || [],
            shippingProfileIds: (product.shippingProfiles || []).map(
              (sp) => sp.id,
            ),
            seo: resolvedSeo,
            lastStockAddedAt: product.lastStockAddedAt ?? null,
            lastStockAmount: product.lastStockAmount,
          });
          setSelectedShippingProfiles(product.shippingProfiles || []);
          setSeoTouched({
            title: Boolean(
              savedSeo?.title?.trim() && savedSeo.title.trim() !== defaultTitle,
            ),
            description: Boolean(
              savedSeo?.description?.trim() &&
              savedSeo.description.trim() !== defaultDesc,
            ),
          });
          setSelectedImages(product.images || []);
          setSelectedCategories(cats);
          setSelectedCollections(cols);
          setDefaultVariantStock(
            !product.variants || product.variants.length === 0
              ? (product.totalStock ?? 0)
              : 0,
          );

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
    setFormData((prev) => {
      const next = { ...prev, [key]: value };
      if (
        key === "name" ||
        key === "shortDescription" ||
        key === "description"
      ) {
        const nextTitle = next.name.trim();
        const nextDesc = (
          next.shortDescription.trim() || stripMarkdownForSeo(next.description)
        ).slice(0, 160);

        next.seo = {
          ...prev.seo,
          title: seoTouched.title ? prev.seo.title : nextTitle,
          description: seoTouched.description ? prev.seo.description : nextDesc,
        };
      }
      return next;
    });
  }

  const defaultSeoTitle = formData.name.trim();
  const defaultSeoDescription = (
    formData.shortDescription.trim() ||
    stripMarkdownForSeo(formData.description)
  ).slice(0, 160);
  const displaySeoSlug =
    formFor === "edit" &&
    loadedProductMeta.slug &&
    formData.name.trim() === loadedProductMeta.name
      ? loadedProductMeta.slug
      : slugify(formData.name);

  const handleSeoChange = (
    nextSeo: ProductSeoType,
    fieldEdited?: "title" | "description",
  ) => {
    if (fieldEdited) {
      setSeoTouched((prev) => ({ ...prev, [fieldEdited]: true }));
    }
    setFormData((prev) => ({ ...prev, seo: nextSeo }));
  };

  const handleResetSeo = () => {
    setSeoTouched({ title: false, description: false });
    setFormData((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        title: defaultSeoTitle,
        description: defaultSeoDescription,
      },
    }));
  };

  const handleSelectedImageChange = (images: ProductImageType[]) => {
    setSelectedImages(images);
    handleFormData(
      "imageIds",
      images.map((img) => img.imageId),
    );
  };

  const handleSelectedCategoryChange = (categories: CategoryDto[]) => {
    const previousCategories = selectedCategories;
    setSelectedCategories(categories);
    handleFormData(
      "categoryIds",
      categories.map((c) => c.id),
    );

    if (formFor !== "edit" || !productId || !storeId) return;

    dispatch(
      syncProductCategoriesThunk({
        storeId,
        productId,
        categoryIds: categories.map((c) => c.id),
      }),
    )
      .unwrap()
      .then((savedCategories: CategoryDto[]) => {
        setSelectedCategories(savedCategories);
        handleFormData(
          "categoryIds",
          savedCategories.map((c) => c.id),
        );
        toast.success("Product categories updated.");
      })
      .catch(() => {
        setSelectedCategories(previousCategories);
        handleFormData(
          "categoryIds",
          previousCategories.map((c) => c.id),
        );
      });
  };

  const handleSelectedCollectionChange = (collections: CollectionRefDto[]) => {
    const previousCollections = selectedCollections;
    setSelectedCollections(collections);
    handleFormData(
      "collectionIds",
      collections.map((c) => c.id),
    );

    if (formFor !== "edit" || !productId || !storeId) return;

    dispatch(
      syncProductCollectionsThunk({
        storeId,
        productId,
        collectionIds: collections.map((c) => c.id),
      }),
    )
      .unwrap()
      .then((savedCollections: CollectionRefDto[]) => {
        setSelectedCollections(savedCollections);
        handleFormData(
          "collectionIds",
          savedCollections.map((c) => c.id),
        );
        toast.success("Product collections updated.");
      })
      .catch(() => {
        setSelectedCollections(previousCollections);
        handleFormData(
          "collectionIds",
          previousCollections.map((c) => c.id),
        );
      });
  };

  const handleSelectedShippingProfilesChange = (
    profiles: ProductShippingProfileType[],
  ) => {
    setSelectedShippingProfiles(profiles);
    handleFormData(
      "shippingProfileIds",
      profiles.map((p) => p.id),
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

    if (key === "totalStock" && formData.variants.length === 0) {
      setDefaultVariantStock(typeof safeValue === "number" ? safeValue : 0);
    }
  };

  const handleVariantsChange = (
    variantOptions: VariantOptionType[],
    variants: ProductVariantType[],
  ) => {
    const variantStockSum = variants.reduce(
      (sum, v) => sum + (v.stock || 0),
      0,
    );
    setFormData((prev) => ({
      ...prev,
      variantOptions,
      variants,
      ...(prev.trackInventory && variants.length > 0
        ? { totalStock: variantStockSum }
        : {}),
    }));
    if (formData.trackInventory && variants.length > 0) {
      setLocalInputs((prev) => ({
        ...prev,
        totalStock: String(variantStockSum),
      }));
    }
  };

  const buildSubmitPayload = () => {
    const hasVariants = formData.variants.length > 0;
    const effectiveTotalStock =
      formData.trackInventory && hasVariants
        ? formData.variants.reduce((sum, v) => sum + (v.stock || 0), 0)
        : formData.totalStock;

    return {
      ...formData,
      storeId,
      shortDescription: formData.shortDescription.trim() || undefined,
      totalStock: effectiveTotalStock,
      seo: {
        title: formData.seo.title.trim() || defaultSeoTitle,
        description: formData.seo.description.trim() || defaultSeoDescription,
        keywords: formData.seo.keywords,
      },
      variants: formData.variants.map((v, idx) => ({
        ...(v.id ? { id: v.id } : {}),
        title: v.title,
        options: v.options,
        sku: v.sku?.trim() || null,
        gtin: v.gtin?.trim() || null,
        price: v.price,
        stock: v.stock,
        imageId: v.imageId || null,
        sortOrder: idx,
      })),
    };
  };

  const handleCreateProduct = async () => {
    if (!formData || !storeId) return;
    await dispatch(addNewProductThunk(buildSubmitPayload()))
      .unwrap()
      .then(() => {
        toast.success("Product created");
        dispatch(invalidateProductPages());
        navigate(`/inventory`);
      });
  };

  const handleUpdateProduct = async () => {
    if (!formData || !storeId) return;
    await dispatch(updateProductThunk({ ...buildSubmitPayload(), productId }))
      .unwrap()
      .then((updated: ProductDto) => {
        if (updated?.slug) {
          setLoadedProductMeta({
            name: updated.name.trim(),
            slug: updated.slug,
          });
        }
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
  }, [setActionButtons, isLoading, isSubmitting, formData]);

  const baseUnitLabel = convertUnit(
    formData.stockUnit,
    storeSettings.customUnits,
  );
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
    v === null || v === undefined
      ? "—"
      : `${currencySymbol}${v.toLocaleString()}`;

  const stockStatus: { label: string; variant: BadgeVariant } =
    !formData.trackInventory
      ? { label: "Not tracked", variant: "secondary" }
      : formData.totalStock <= 0
        ? { label: "Out of stock", variant: "danger" }
        : formData.alertThreshold > 0 &&
            formData.totalStock <= formData.alertThreshold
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
            <img
              src={coverImage}
              alt={formData.name || "Product image"}
              className="size-full object-contain"
            />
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
              {formData.collectionIds.length > 0 && (
                <Badge variant="outline">
                  {formData.collectionIds.length} collection
                  {formData.collectionIds.length === 1 ? "" : "s"}
                </Badge>
              )}
              {formData.variants.length > 0 && (
                <Badge variant="info">
                  {formData.variants.length} variant
                  {formData.variants.length === 1 ? "" : "s"}
                </Badge>
              )}
            </div>
            <p className="truncate text-base font-semibold">
              {formData.name || "Untitled product"}
            </p>
            {formData.shortDescription && (
              <p className="line-clamp-2 text-xs text-muted-foreground">
                {formData.shortDescription}
              </p>
            )}
          </div>
          <Separator />
          <div className="space-y-2.5">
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
                  <span
                    className={
                      avgMargin < 0 ? "text-destructive" : "text-success"
                    }
                  >
                    {avgMargin.toFixed(1)}%
                  </span>
                )
              }
            />
            <SummaryRow
              label="Shipping"
              value={
                formData.deliverToAllLocations
                  ? "All locations"
                  : formData.shippingProfileIds.length > 0
                    ? `${formData.shippingProfileIds.length} profile${formData.shippingProfileIds.length === 1 ? "" : "s"}`
                    : "Default"
              }
            />
          </div>
        </div>
      </Card>

      {/* Organisation */}
      <FormSection
        title="Organization"
        description="Group the product for search, reports, coupons and storefront collections."
      >
        <FormField label="Categories">
          <CategorySelector
            value={selectedCategories}
            onChange={handleSelectedCategoryChange}
          />
        </FormField>
        <FormField label="Collections">
          <CollectionSelector
            storeId={storeId}
            value={selectedCollections}
            onChange={handleSelectedCollectionChange}
            disabled={isLoading}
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
        <FormField
          label="Short description / tagline"
          htmlFor="short-description"
        >
          <Input
            placeholder="e.g. Handcrafted matte finish mug for everyday coffee"
            id="short-description"
            maxLength={255}
            value={formData.shortDescription}
            onValueChange={(e) => handleFormData("shortDescription", e)}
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
          <FormField
            label="Buying price"
            htmlFor="price"
            required
            hint={`Per 1 ${baseUnitLabel}`}
          >
            <PriceInput
              placeholder="0.00"
              id="price"
              value={localInputs.buyingPricePerQuantity}
              onValueChange={(e) =>
                handleNumberChange("buyingPricePerQuantity", e)
              }
              disabled={isLoading}
            />
          </FormField>
          <FormField
            label="MRP"
            htmlFor="mrp"
            hint="Maximum retail price (optional)"
          >
            <PriceInput
              placeholder="0.00"
              id="mrp"
              value={localInputs.mrp}
              onValueChange={(e) => handleNumberChange("mrp", e)}
              disabled={isLoading}
            />
          </FormField>
          <FormField
            label="Base unit"
            htmlFor="stock-unit"
            required
            hint="Unit stock is counted in"
          >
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
        description="Price per quantity - add tiers for bulk or pack pricing."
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
          <FormField label="Barcode" htmlFor="gtin">
            <div className="flex w-full">
              <Select
                value={formData.barcodeType}
                onChange={(val) =>
                  handleFormData("barcodeType", val as BarcodeType)
                }
                options={BarcodeTypeOptions}
                disabled={isLoading}
                className="w-28 shrink-0 **:data-[slot=select-trigger]:rounded-r-none **:data-[slot=select-trigger]:border-r-0 **:data-[slot=select-trigger]:bg-muted"
              />
              <Input
                placeholder={BarcodeTypePlaceholderMap[formData.barcodeType]}
                id="gtin"
                value={formData.gtin}
                onValueChange={(e) => handleFormData("gtin", e)}
                disabled={isLoading}
                suffix={
                  formData.gtin.trim() ? (
                    <InputGroupButton
                      size="icon-xs"
                      onClick={() => setBarcodeModalOpen(true)}
                      title="Preview & download barcode"
                      aria-label="Preview & download barcode"
                    >
                      <ScanBarcode />
                    </InputGroupButton>
                  ) : undefined
                }
                inputClass="font-mono"
                className="min-w-0 flex-1 rounded-l-none font-mono **:data-[slot=input-group]:rounded-l-none"
              />
            </div>
            <BarcodePreviewModal
              open={barcodeModalOpen}
              onClose={() => setBarcodeModalOpen(false)}
              value={formData.gtin}
              barcodeType={formData.barcodeType}
              productName={formData.name || undefined}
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
            const variantStockSum = formData.variants.reduce(
              (sum, v) => sum + (v.stock || 0),
              0,
            );
            const effectiveStock =
              e && formData.variants.length > 0
                ? variantStockSum
                : formData.totalStock;

            handleFormData("trackInventory", e);
            if (e && formData.variants.length > 0) {
              handleFormData("totalStock", variantStockSum);
              setLocalInputs((prev) => ({
                ...prev,
                totalStock: String(variantStockSum),
              }));
            }
            if (
              e &&
              (!formData.alertThreshold || formData.alertThreshold === 0) &&
              effectiveStock > 0
            ) {
              const defaultThreshold =
                Math.round(effectiveStock * 0.1 * 100) / 100;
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
                  formData.variants.length > 0
                    ? "Auto-calculated from variant quantities"
                    : formData.lastStockAddedAt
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
                  disabled={isLoading || formData.variants.length > 0}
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

      {/* Variants */}
      <FormSection
        title="Variants"
        description="Add up to 3 options like color, size, or style."
        info={descriptiveTooltip.VARIANTS}
      >
        <ProductVariantsSection
          variantOptions={formData.variantOptions}
          variants={formData.variants}
          onChange={handleVariantsChange}
          defaultPrice={formData.pricePerQuantity[0]?.price ?? 0}
          defaultStock={defaultVariantStock}
          baseUnitLabel={baseUnitLabel}
          trackInventory={formData.trackInventory}
          disabled={isLoading}
        />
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

      {/* Shipping */}
      <FormSection
        title="Shipping"
        description="Choose shipping profiles or allow delivery to all locations."
        info={descriptiveTooltip.SHIPPING}
      >
        <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/20 p-3.5">
          <Checkbox
            id="deliver-to-all-locations"
            checked={formData.deliverToAllLocations}
            onCheckedChange={(checked) =>
              handleFormData("deliverToAllLocations", Boolean(checked))
            }
            disabled={isLoading}
            className="mt-0.5"
          />
          <div className="space-y-0.5">
            <label
              htmlFor="deliver-to-all-locations"
              className="cursor-pointer text-sm font-medium text-foreground"
            >
              Deliver to all locations
            </label>
            <p className="text-xs text-muted-foreground">
              Allow delivery to any address regardless of shipping zone
              restrictions.
            </p>
          </div>
        </div>

        <FormField
          label="Shipping profiles"
          hint="Assign one or more shipping profiles for delivery zones and rate calculation."
        >
          <ShippingProfileSelector
            storeId={storeId}
            value={selectedShippingProfiles}
            onChange={handleSelectedShippingProfilesChange}
            disabled={isLoading}
          />
        </FormField>
      </FormSection>

      {/* Search engine listing (SEO) */}
      <FormSection
        title="Search engine listing"
        description="Preview how this product appears in search results."
        info={descriptiveTooltip.SEO}
        action={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setIsSeoEditing((p) => !p)}
            disabled={isLoading}
            tooltip={isSeoEditing ? "Done editing SEO" : "Edit SEO"}
            aria-label={isSeoEditing ? "Done editing SEO" : "Edit SEO"}
          >
            {isSeoEditing ? (
              <Check className="size-4" />
            ) : (
              <Pencil className="size-4" />
            )}
          </Button>
        }
      >
        <ProductSeoSection
          value={formData.seo}
          slug={displaySeoSlug}
          defaultTitle={defaultSeoTitle}
          defaultDescription={defaultSeoDescription}
          isEditing={isSeoEditing}
          isCustomized={seoTouched.title || seoTouched.description}
          onChange={handleSeoChange}
          onResetDefaults={handleResetSeo}
          onDoneEditing={() => setIsSeoEditing(false)}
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
