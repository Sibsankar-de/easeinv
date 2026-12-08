"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { InputGroupText } from "@/components/ui/input-group";
import { PageHeading } from "@/components/ui/page-heading";
import {
  FormActions,
  FormField,
  FormLayout,
  FormSection,
  FormSwitch,
} from "@/components/ui/form-layout";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";import {
  ShippingProfileDto,
  ShippingProfileCreateUpdateDto,
} from "@/types/dto/shippingProfileDto";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch } from "@/store/store";
import {
  createShippingProfileThunk,
  updateShippingProfileThunk,
  fetchShippingProfileByIdThunk,
  invalidateShippingProfilePages,
  selectShippingProfileState,
} from "@/store/features/shippingProfileSlice";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { toast } from "@/utils/toast";
import { FormSkeleton } from "@/components/ui/skeleton";

interface ShippingProfileFormProps {
  initialData?: ShippingProfileDto | null;
  isEditing?: boolean;
}

interface ShippingProfileFormData {
  name: string;
  description: string;
  isDefault: boolean;
  isActive: boolean;
  fallbackRate: number | string;
}

const initialFormData: ShippingProfileFormData = {
  name: "",
  description: "",
  isDefault: false,
  isActive: true,
  fallbackRate: 0,
};

const getFormTitle = (isEditing: boolean) =>
  isEditing ? "Edit Shipping Profile" : "Create Shipping Profile";

const getFormDescription = (isEditing: boolean) =>
  isEditing
    ? "Update your shipping profile details, description, and status."
    : "Define a new shipping profile to configure delivery zones and custom rate rules.";

const getCardTitle = (isEditing: boolean) =>
  isEditing ? "Profile Details" : "General Information";

const getSubmitButtonLabel = (isEditing: boolean) =>
  isEditing ? "Save Changes" : "Create Profile";

export const ShippingProfileForm: React.FC<ShippingProfileFormProps> = ({
  initialData: propInitialData,
  isEditing = false,
}) => {
  const params = useParams();
  const routeProfileId = params?.profile_id as string | undefined;
  const { storeId, navigate } = useStoreNavigation();
  const {
    data: { currencySymbol },
  } = useSelector(selectCurrentStoreState);
  const dispatch = useDispatch<AppDispatch>();
  const {
    data: { currentProfile },
    getStatus,
    createStatus,
    updateStatus,
  } = useSelector(selectShippingProfileState);

  const profile = propInitialData || (isEditing ? currentProfile : null);
  const activeProfileId = profile?.id || routeProfileId;

  const isSaving = createStatus === "loading" || updateStatus === "loading";

  const [formData, setFormData] = useState<ShippingProfileFormData>(() => ({
    name: profile?.name || "",
    description: profile?.description || "",
    isDefault: profile?.isDefault ?? false,
    isActive: profile?.isActive ?? true,
    fallbackRate: profile?.fallbackRate ?? 0,
  }));
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const handleInputChange = <K extends keyof ShippingProfileFormData>(
    field: K,
    value: ShippingProfileFormData[K],
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  useEffect(() => {
    if (isEditing && !propInitialData && routeProfileId && storeId) {
      dispatch(
        fetchShippingProfileByIdThunk({ storeId, profileId: routeProfileId }),
      );
    }
  }, [isEditing, propInitialData, routeProfileId, storeId, dispatch]);

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name,
        description: profile.description || "",
        isDefault: profile.isDefault,
        isActive: profile.isActive,
        fallbackRate: profile.fallbackRate ?? 0,
      });
    }
  }, [profile]);

  const validate = () => {
    const newErrors: { [key: string]: string } = {};
    if (!formData.name.trim()) {
      newErrors.name = "Profile name is required";
    }
    if (
      formData.fallbackRate !== "" &&
      (isNaN(Number(formData.fallbackRate)) ||
        Number(formData.fallbackRate) < 0)
    ) {
      newErrors.fallbackRate = "Fallback rate must be non-negative";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload: ShippingProfileCreateUpdateDto = {
      name: formData.name.trim(),
      description: formData.description.trim() || null,
      isDefault: formData.isDefault,
      isActive: formData.isActive,
      fallbackRate: Number(formData.fallbackRate) || 0,
    };

    if (isEditing && activeProfileId) {
      dispatch(
        updateShippingProfileThunk({
          storeId,
          profileId: activeProfileId,
          data: payload,
        }),
      )
        .unwrap()
        .then((updated) => {
          toast.success("Shipping profile updated successfully.");
          dispatch(invalidateShippingProfilePages());
          navigate(`/settings/shipping/${updated.id}`);
        })
        .catch((err: any) => {
          toast.error(
            err?.data?.message || "Failed to update shipping profile",
          );
        });
    } else {
      dispatch(
        createShippingProfileThunk({
          storeId,
          data: payload,
        }),
      )
        .unwrap()
        .then((created) => {
          toast.success("Shipping profile created successfully.");
          dispatch(invalidateShippingProfilePages());
          navigate(`/settings/shipping/${created.id}`);
        })
        .catch((err: any) => {
          toast.error(
            err?.data?.message || "Failed to create shipping profile",
          );
        });
    }
  };

  const heading = (
    <PageHeading
      title={getFormTitle(isEditing)}
      description={getFormDescription(isEditing)}
    />
  );

  if (isEditing && getStatus === "loading" && !profile) {
    return (
      <>
        {heading}
        <FormLayout aside={<FormSkeleton rows={2} />}>
          <FormSkeleton rows={3} />
        </FormLayout>
      </>
    );
  }

  const aside = (
    <>
      <FormSection
        title="Status"
        action={
          <Badge variant={formData.isActive ? "success" : "secondary"}>
            {formData.isActive ? "Enabled" : "Disabled"}
          </Badge>
        }
      >
        <FormSwitch
          id="shipping-profile-active-toggle"
          title="Enable profile"
          description="Orders can calculate delivery fees with this profile."
          checked={formData.isActive}
          onCheckedChange={(val) => handleInputChange("isActive", val)}
          disabled={isSaving}
        />
        <FormSwitch
          id="shipping-profile-default-toggle"
          title="Default profile"
          description="Used for products without a specific profile."
          checked={formData.isDefault}
          onCheckedChange={(val) => handleInputChange("isDefault", val)}
          disabled={isSaving}
        />
      </FormSection>

      <FormSection title="How rates are calculated">
        <ol className="space-y-3 text-sm">
          {[
            ["Zones", "Group the regions you deliver to."],
            ["Rules", "Set rates per zone by weight, order value or quantity."],
            ["Fallback", "Applied when no zone or rule matches the order."],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <div>
                <p className="font-medium">{title}</p>
                <p className="text-xs text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        {!isEditing && (
          <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
            You can add zones and rules after creating the profile.
          </p>
        )}
      </FormSection>
    </>
  );

  return (
    <>
      {heading}
      <form onSubmit={handleSubmit}>
        <FormLayout aside={aside}>
          <FormSection title={getCardTitle(isEditing)}>
            <FormField label="Profile name" required>
              <Input
                placeholder="e.g. Standard Delivery, Express Shipping, Heavy Freight"
                value={formData.name}
                onValueChange={(val) => handleInputChange("name", val)}
                isInvalid={!!errors.name}
                errorMessage={errors.name}
                disabled={isSaving}
              />
            </FormField>
            <FormField label="Description">
              <Textarea
                placeholder="Which orders or products this profile covers…"
                value={formData.description}
                onValueChange={(val) => handleInputChange("description", val)}
                disabled={isSaving}
                rows={3}
              />
            </FormField>
          </FormSection>

          <FormSection
            title="Fallback rate"
            description="Charged when no shipping zone or rule matches an order."
          >
            <FormField label="Rate" className="max-w-xs">
              <Input
                type="number"
                placeholder="0.00"
                value={formData.fallbackRate}
                onValueChange={(val) => handleInputChange("fallbackRate", val)}
                isInvalid={!!errors.fallbackRate}
                errorMessage={errors.fallbackRate}
                disabled={isSaving}
                icon={<InputGroupText>{currencySymbol}</InputGroupText>}
              />
            </FormField>
          </FormSection>

          <FormActions>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigate(
                  isEditing && activeProfileId
                    ? `/settings/shipping/${activeProfileId}`
                    : "/settings/shipping",
                )
              }
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving} loading={isSaving}>
              {getSubmitButtonLabel(isEditing)}
            </Button>
          </FormActions>
        </FormLayout>
      </form>
    </>
  );
};
