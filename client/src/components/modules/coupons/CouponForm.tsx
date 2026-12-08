"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { FormSkeleton } from "@/components/ui/skeleton";
import { CategorySelector } from "@/components/modules/inventory/CategorySelector";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { useNavContext } from "@/contexts/NavContext";
import { NavActionButton } from "../navbar/Navbar";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import {
  createCouponThunk,
  getCouponDetailsThunk,
  updateCouponThunk,
  invalidateCouponPages,
  selectCouponState,
} from "@/store/features/couponSlice";
import { CouponCreateUpdateDto, CouponDto } from "@/types/dto/couponDto";
import { CategoryDto } from "@/types/dto/categoryDto";
import { toast } from "@/utils/toast";
import { Banknote, CloudCheck, Copy, Percent } from "lucide-react";
import { fetchCategoriesThunk } from "@/store/features/inventorySlice";
import { AppDispatch } from "@/store/store";

import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { InputGroupText } from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  FormActions,
  FormField,
  FormLayout,
  FormSection,
  FormSwitch,
} from "@/components/ui/form-layout";
import { formatDateDisplay } from "@/utils/date-utils";

export const CouponForm = ({ formFor }: { formFor: "create" | "edit" }) => {
  const params = useParams();
  const storeId = params?.store_id as string;
  const couponId = params?.coupon_id as string;

  const dispatch = useDispatch<AppDispatch>();
  const { navigate } = useStoreNavigation();
  const { setActionButtons } = useNavContext();

  const { getStatus, createStatus, updateStatus } =
    useSelector(selectCouponState);
  const {
    data: { currencySymbol },
  } = useSelector(selectCurrentStoreState);

  // Form State
  const [formData, setFormData] = useState<CouponCreateUpdateDto>({
    name: "",
    code: "",
    description: "",
    discountType: "PERCENT",
    discountValue: 0,
    maxDiscount: undefined,
    minOrderValue: undefined,
    usageLimit: undefined,
    perCustomerLimit: undefined,
    isActive: true,
    startsAt: null,
    endsAt: null,
    categoryIds: [],
    useAllCategories: false,
  });

  const [selectedCategories, setSelectedCategories] = useState<CategoryDto[]>(
    [],
  );

  // Local string inputs for numeric fields to ensure smooth typing
  const [localInputs, setLocalInputs] = useState({
    discountValue: "",
    maxDiscount: "",
    minOrderValue: "",
    usageLimit: "",
    perCustomerLimit: "",
  });

  // Fetch store categories if not loaded
  useEffect(() => {
    if (storeId) {
      dispatch(fetchCategoriesThunk(storeId));
    }
  }, [storeId, dispatch]);

  // Load existing coupon data in edit mode
  useEffect(() => {
    if (formFor === "edit" && couponId && storeId) {
      dispatch(getCouponDetailsThunk({ storeId, couponId }))
        .unwrap()
        .then((coupon: CouponDto) => {
          const cats = coupon.categories || [];
          setFormData({
            name: coupon.name,
            code: coupon.code,
            description: coupon.description || "",
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            maxDiscount: coupon.maxDiscount ?? undefined,
            minOrderValue: coupon.minOrderValue ?? undefined,
            usageLimit: coupon.usageLimit ?? undefined,
            perCustomerLimit: coupon.perCustomerLimit ?? undefined,
            isActive: coupon.isActive,
            startsAt: coupon.startsAt ? coupon.startsAt.split("T")[0] : null,
            endsAt: coupon.endsAt ? coupon.endsAt.split("T")[0] : null,
            categoryIds: cats.map((c) => c.id),
            useAllCategories: cats.length === 0,
          });

          setSelectedCategories(cats);

          setLocalInputs({
            discountValue:
              coupon.discountValue !== undefined
                ? String(coupon.discountValue)
                : "",
            maxDiscount:
              coupon.maxDiscount !== undefined && coupon.maxDiscount !== null
                ? String(coupon.maxDiscount)
                : "",
            minOrderValue:
              coupon.minOrderValue !== undefined &&
              coupon.minOrderValue !== null
                ? String(coupon.minOrderValue)
                : "",
            usageLimit:
              coupon.usageLimit !== undefined && coupon.usageLimit !== null
                ? String(coupon.usageLimit)
                : "",
            perCustomerLimit:
              coupon.perCustomerLimit !== undefined &&
              coupon.perCustomerLimit !== null
                ? String(coupon.perCustomerLimit)
                : "",
          });
        })
        .catch(() => {
          toast.error("Failed to load coupon details");
          navigate("/coupons");
        });
    }
  }, [formFor, couponId, storeId, dispatch, navigate]);

  const handleFieldChange = <K extends keyof CouponCreateUpdateDto>(
    key: K,
    value: CouponCreateUpdateDto[K],
  ) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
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
    const safeValue = isNaN(numValue) ? undefined : numValue;

    handleFieldChange(key as keyof CouponCreateUpdateDto, safeValue);
  };

  const handleSelectedCategoryChange = (categories: CategoryDto[]) => {
    setSelectedCategories(categories);
    handleFieldChange(
      "categoryIds",
      categories.map((c) => c.id),
    );
  };

  const validateForm = (): boolean => {
    if (!formData.name.trim()) {
      toast.warn("Please enter a coupon name");
      return false;
    }
    if (!formData.code.trim()) {
      toast.warn("Please enter a coupon code");
      return false;
    }
    if (formData.discountValue <= 0) {
      toast.warn("Discount value must be greater than 0");
      return false;
    }
    if (formData.discountType === "PERCENT" && formData.discountValue > 100) {
      toast.warn("Percentage discount cannot exceed 100%");
      return false;
    }
    if (
      formData.startsAt &&
      formData.endsAt &&
      formData.endsAt < formData.startsAt
    ) {
      toast.warn("End date must be after or equal to start date");
      return false;
    }
    return true;
  };

  const handleSaveCoupon = async () => {
    if (!validateForm() || !storeId) return;

    const payload: CouponCreateUpdateDto = {
      ...formData,
      code: formData.code.trim().toUpperCase(),
      name: formData.name.trim(),
      description: formData.description?.trim() || null,
      categoryIds: formData.useAllCategories ? [] : formData.categoryIds,
    };

    if (formFor === "create") {
      await dispatch(createCouponThunk({ storeId, data: payload }))
        .unwrap()
        .then(() => {
          toast.success("Coupon created successfully!");
          dispatch(invalidateCouponPages());
          navigate("/coupons");
        });
    } else {
      await dispatch(updateCouponThunk({ storeId, couponId, data: payload }))
        .unwrap()
        .then(() => {
          toast.success("Coupon updated successfully!");
          dispatch(invalidateCouponPages());
          navigate("/coupons");
        });
    }
  };

  const isSubmitting = createStatus === "loading" || updateStatus === "loading";
  const isLoading = getStatus === "loading" || isSubmitting;

  useEffect(() => {
    setActionButtons(
      <NavActionButton
        onClick={handleSaveCoupon}
        disabled={isSubmitting || isLoading}
        loading={isSubmitting}
      >
        <CloudCheck size={17} />
        {formFor === "create" ? "Create Coupon" : "Save Changes"}
      </NavActionButton>,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setActionButtons, isLoading, isSubmitting, formData, formFor]);

  /* ---------------------------- live summary ---------------------------- */
  const today = new Date().toISOString().slice(0, 10);
  const startsAt = formData.startsAt ? String(formData.startsAt).slice(0, 10) : null;
  const endsAt = formData.endsAt ? String(formData.endsAt).slice(0, 10) : null;
  const status: { label: string; variant: BadgeVariant } = !formData.isActive
    ? { label: "Inactive", variant: "secondary" }
    : endsAt && endsAt < today
      ? { label: "Expired", variant: "danger" }
      : startsAt && startsAt > today
        ? { label: "Scheduled", variant: "info" }
        : { label: "Active", variant: "success" };

  const money = (v?: number | null) => `${currencySymbol}${(v ?? 0).toLocaleString()}`;
  const isPercent = formData.discountType === "PERCENT";
  const summaryLines: string[] = [
    formData.discountValue > 0
      ? isPercent
        ? `${formData.discountValue}% off${formData.maxDiscount ? `, up to ${money(formData.maxDiscount)}` : ""}`
        : `${money(formData.discountValue)} off the order`
      : "Set a discount value",
    formData.minOrderValue
      ? `Minimum order of ${money(formData.minOrderValue)}`
      : "No minimum order requirement",
    formData.useAllCategories
      ? "Applies to all categories"
      : selectedCategories.length
        ? `Applies to ${selectedCategories.length} categor${selectedCategories.length === 1 ? "y" : "ies"}`
        : "Applies to no categories yet",
    formData.usageLimit
      ? `Limited to ${formData.usageLimit} total uses`
      : "Unlimited total uses",
    formData.perCustomerLimit
      ? `${formData.perCustomerLimit} use${formData.perCustomerLimit === 1 ? "" : "s"} per customer`
      : "No per-customer limit",
    startsAt || endsAt
      ? `Active ${startsAt ? `from ${formatDateDisplay(startsAt)}` : "now"}${endsAt ? ` until ${formatDateDisplay(endsAt)}` : ""}`
      : "Active with no end date",
  ];

  if (formFor === "edit" && getStatus === "loading") {
    return (
      <FormLayout aside={<FormSkeleton rows={3} />}>
        <FormSkeleton rows={6} />
      </FormLayout>
    );
  }

  const aside = (
    <>
      <FormSection
        title="Status"
        action={<Badge variant={status.variant}>{status.label}</Badge>}
      >
        <FormSwitch
          id="coupon-active"
          title="Active"
          description="Inactive coupons can't be redeemed."
          checked={formData.isActive ?? true}
          onCheckedChange={(checked) => handleFieldChange("isActive", checked)}
          disabled={isLoading}
        />
      </FormSection>

      <FormSection title="Summary">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-primary/30 bg-accent/50 px-3 py-2.5">
          <span className="truncate font-mono text-base font-semibold tracking-wider text-primary">
            {formData.code || "CODE"}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            tooltip="Copy code"
            aria-label="Copy code"
            disabled={!formData.code}
            onClick={() => {
              navigator.clipboard?.writeText(formData.code);
              toast.success("Code copied");
            }}
          >
            <Copy />
          </Button>
        </div>
        {formData.name && <p className="text-sm font-medium">{formData.name}</p>}
        <ul className="space-y-2 text-sm text-muted-foreground">
          {summaryLines.map((line) => (
            <li key={line} className="flex gap-2">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground/60" />
              {line}
            </li>
          ))}
        </ul>
      </FormSection>
    </>
  );

  return (
    <FormLayout aside={aside}>
      {/* Details */}
      <FormSection title="Coupon details">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField label="Name" htmlFor="name" required hint="Shown to you, not to customers.">
            <Input
              id="name"
              placeholder="e.g. Summer Festival Special"
              value={formData.name}
              onValueChange={(e) => handleFieldChange("name", e)}
              disabled={isLoading}
            />
          </FormField>
          <FormField label="Code" htmlFor="code" required hint="Customers enter this at checkout.">
            <Input
              id="code"
              placeholder="e.g. SUMMER50"
              value={formData.code}
              onValueChange={(e) => handleFieldChange("code", e.toUpperCase())}
              disabled={isLoading}
              className="font-mono uppercase"
            />
          </FormField>
        </div>
        <FormField label="Description" htmlFor="description">
          <Textarea
            id="description"
            placeholder="When and how this coupon applies…"
            value={formData.description || ""}
            onValueChange={(e) => handleFieldChange("description", e)}
            disabled={isLoading}
            rows={2}
          />
        </FormField>
      </FormSection>

      {/* Discount value */}
      <FormSection title="Discount value">
        <ToggleGroup
          variant="outline"
          value={[formData.discountType]}
          onValueChange={(vals) => {
            const next = vals[vals.length - 1] as CouponCreateUpdateDto["discountType"] | undefined;
            if (next) handleFieldChange("discountType", next);
          }}
          disabled={isLoading}
          className="w-full sm:w-auto"
        >
          <ToggleGroupItem value="PERCENT" className="flex-1 px-4 data-pressed:border-primary/30 data-pressed:bg-primary/10 data-pressed:text-primary sm:flex-none">
            <Percent />
            Percentage
          </ToggleGroupItem>
          <ToggleGroupItem value="FIXED" className="flex-1 px-4 data-pressed:border-primary/30 data-pressed:bg-primary/10 data-pressed:text-primary sm:flex-none">
            <Banknote />
            Fixed amount
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField
            label={isPercent ? "Discount percentage" : "Discount amount"}
            htmlFor="discountValue"
            required
          >
            <Input
              id="discountValue"
              type="number"
              min="0"
              max={isPercent ? "100" : undefined}
              step="any"
              placeholder={isPercent ? "e.g. 20" : "e.g. 50"}
              value={localInputs.discountValue}
              onValueChange={(e) => handleNumberChange("discountValue", e)}
              disabled={isLoading}
              suffix={
                <InputGroupText>{isPercent ? "%" : currencySymbol}</InputGroupText>
              }
            />
          </FormField>
          {isPercent && (
            <FormField label="Maximum discount" htmlFor="maxDiscount" hint="Optional cap per order.">
              <Input
                id="maxDiscount"
                type="number"
                min="0"
                step="any"
                placeholder="No cap"
                value={localInputs.maxDiscount}
                onValueChange={(e) => handleNumberChange("maxDiscount", e)}
                disabled={isLoading}
                icon={<InputGroupText>{currencySymbol}</InputGroupText>}
              />
            </FormField>
          )}
        </div>
      </FormSection>

      {/* Requirements & limits */}
      <FormSection title="Requirements & limits">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormField label="Minimum order value" htmlFor="minOrderValue">
            <Input
              id="minOrderValue"
              type="number"
              min="0"
              step="any"
              placeholder="No minimum"
              value={localInputs.minOrderValue}
              onValueChange={(e) => handleNumberChange("minOrderValue", e)}
              disabled={isLoading}
              icon={<InputGroupText>{currencySymbol}</InputGroupText>}
            />
          </FormField>
          <FormField label="Total usage limit" htmlFor="usageLimit">
            <Input
              id="usageLimit"
              type="number"
              min="1"
              step="1"
              placeholder="Unlimited"
              value={localInputs.usageLimit}
              onValueChange={(e) => handleNumberChange("usageLimit", e)}
              disabled={isLoading}
            />
          </FormField>
          <FormField label="Per customer limit" htmlFor="perCustomerLimit">
            <Input
              id="perCustomerLimit"
              type="number"
              min="1"
              step="1"
              placeholder="Unlimited"
              value={localInputs.perCustomerLimit}
              onValueChange={(e) => handleNumberChange("perCustomerLimit", e)}
              disabled={isLoading}
            />
          </FormField>
        </div>
      </FormSection>

      {/* Eligibility */}
      <FormSection title="Applies to">
        <FormSwitch
          id="all-categories"
          title="All categories"
          description="Every product in the store is eligible."
          checked={formData.useAllCategories ?? false}
          onCheckedChange={(checked) => handleFieldChange("useAllCategories", checked)}
          disabled={isLoading}
        />
        {!formData.useAllCategories && (
          <FormField label="Specific categories">
            <CategorySelector
              value={selectedCategories}
              onChange={handleSelectedCategoryChange}
            />
          </FormField>
        )}
      </FormSection>

      {/* Active dates */}
      <FormSection title="Active dates" description="Leave empty to start now and never expire.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField label="Start date">
            <DateInput
              value={formData.startsAt || ""}
              onChange={(date) => handleFieldChange("startsAt", date || null)}
              placeholder="Starts immediately"
              disabled={isLoading}
            />
          </FormField>
          <FormField label="End date">
            <DateInput
              value={formData.endsAt || ""}
              onChange={(date) => handleFieldChange("endsAt", date || null)}
              placeholder="No end date"
              min={startsAt ?? undefined}
              disabled={isLoading}
            />
          </FormField>
        </div>
      </FormSection>

      <FormActions>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate("/coupons")}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button
          type="button"
          onClick={handleSaveCoupon}
          disabled={isSubmitting || isLoading}
          loading={isSubmitting}
        >
          <CloudCheck />
          {formFor === "create" ? "Create coupon" : "Save changes"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};
