"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Truck, X } from "lucide-react";
import api from "@/configs/axios-config";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ProductShippingProfileType } from "@/types/dto/productDto";
import { ShippingProfileSummaryDto } from "@/types/dto/shippingProfileDto";

interface ShippingProfileSelectorProps {
  storeId: string;
  value: ProductShippingProfileType[];
  onChange: (profiles: ProductShippingProfileType[]) => void;
  disabled?: boolean;
}

export const ShippingProfileSelector = ({
  storeId,
  value = [],
  onChange,
  disabled = false,
}: ShippingProfileSelectorProps) => {
  const [availableProfiles, setAvailableProfiles] = useState<
    ProductShippingProfileType[]
  >([]);
  const [loadedStoreId, setLoadedStoreId] = useState<string | null>(null);
  const isLoading = Boolean(storeId) && loadedStoreId !== storeId;

  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    api
      .get(`/shipping-profiles/${storeId}?page=1&limit=100`)
      .then((res) => {
        if (cancelled) return;
        const docs: ShippingProfileSummaryDto[] = res?.data?.data?.docs || [];
        setAvailableProfiles(
          docs.map((p) => ({
            id: p.id,
            name: p.name,
            isDefault: p.isDefault,
            isActive: p.isActive,
          })),
        );
      })
      .catch(() => {
        if (!cancelled) setAvailableProfiles([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedStoreId(storeId);
      });

    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const selectedIds = useMemo(
    () => new Set(value.map((p) => p.id)),
    [value],
  );

  const unselectedOptions = useMemo(
    () =>
      availableProfiles
        .filter((p) => !selectedIds.has(p.id))
        .map((p) => ({
          key: p.id,
          value: `${p.name}${p.isDefault ? " (Default)" : ""}${!p.isActive ? " (Inactive)" : ""}`,
        })),
    [availableProfiles, selectedIds],
  );

  const handleSelectProfile = (profileId: string) => {
    const matched = availableProfiles.find((p) => p.id === profileId);
    if (!matched || selectedIds.has(matched.id)) return;
    onChange([...value, matched]);
  };

  const handleRemoveProfile = (id: string) => {
    onChange(value.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-3">
      <Select
        value=""
        options={unselectedOptions}
        onChange={handleSelectProfile}
        disabled={disabled || isLoading || unselectedOptions.length === 0}
        placeholder={
          isLoading
            ? "Loading shipping profiles..."
            : availableProfiles.length === 0
              ? "No shipping profiles created yet"
              : unselectedOptions.length === 0
                ? "All shipping profiles selected"
                : "Select shipping profile..."
        }
        icon={<Truck className="size-4" />}
      />

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((profile) => (
            <li key={profile.id}>
              <Badge variant="secondary" className="h-6 gap-1.5 pr-1 text-xs">
                <span>{profile.name}</span>
                {profile.isDefault && (
                  <span className="text-[10px] text-primary font-semibold">
                    Default
                  </span>
                )}
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Remove ${profile.name}`}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-muted-foreground/15 hover:text-foreground"
                  onClick={() => handleRemoveProfile(profile.id)}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {storeId && (
        <div>
          <Link
            href={`/stores/${storeId}/settings/shipping`}
            className="inline-block text-xs font-medium text-primary hover:underline"
          >
            Manage profiles
          </Link>
        </div>
      )}
    </div>
  );
};
