"use client";

import { Globe, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-layout";
import { Input } from "@/components/ui/input";
import { KeywordInput } from "@/components/ui/keyword-input";
import { Textarea } from "@/components/ui/textarea";
import { ProductSeoType } from "@/types/dto/productDto";

interface ProductSeoSectionProps {
  value: ProductSeoType;
  slug: string;
  defaultTitle: string;
  defaultDescription: string;
  isEditing: boolean;
  isCustomized: boolean;
  onChange: (
    next: ProductSeoType,
    fieldEdited?: "title" | "description",
  ) => void;
  onResetDefaults: () => void;
  onDoneEditing: () => void;
  disabled?: boolean;
}

export function stripMarkdownForSeo(raw?: string | null): string {
  return (raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[#*_~`>\-[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const ProductSeoSection = ({
  value,
  slug,
  defaultTitle,
  defaultDescription,
  isEditing,
  isCustomized,
  onChange,
  onResetDefaults,
  onDoneEditing,
  disabled = false,
}: ProductSeoSectionProps) => {
  const effectiveTitle = value.title || defaultTitle;
  const effectiveDescription = value.description || defaultDescription;

  return (
    <div className="space-y-4">
      {/* Live Search Engine Preview */}
      <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
            <Globe className="size-3.5 shrink-0" />
            <span className="truncate font-mono">
              /products/{slug || "product-handle"}
            </span>
          </div>
          {isCustomized && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onResetDefaults}
              disabled={disabled}
              className="shrink-0 text-xs text-primary"
            >
              <RotateCcw className="size-3" />
              Reset to product details
            </Button>
          )}
        </div>
        <p className="truncate text-base font-medium text-primary">
          {effectiveTitle || "Untitled product"}
        </p>
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {effectiveDescription ||
            "Add a short description or product details to preview how this product appears in search engine listings."}
        </p>
      </div>

      {/* Collapsible Editable SEO Fields */}
      {isEditing && (
        <div className="space-y-4 border-t border-border pt-4">
          <FormField
            label="Page title"
            htmlFor="seo-title"
            hint={`${value.title.length}/70 characters recommended`}
          >
            <Input
              id="seo-title"
              placeholder={defaultTitle || "e.g. Ceramic coffee mug"}
              maxLength={160}
              value={value.title}
              onValueChange={(val) =>
                onChange({ ...value, title: val }, "title")
              }
              disabled={disabled}
            />
          </FormField>

          <FormField
            label="Meta description"
            htmlFor="seo-description"
            hint={`${value.description.length}/160 characters recommended`}
          >
            <Textarea
              id="seo-description"
              rows={3}
              maxLength={320}
              placeholder={
                defaultDescription ||
                "Brief summary shown in search engine results..."
              }
              value={value.description}
              onValueChange={(val) =>
                onChange({ ...value, description: val }, "description")
              }
              disabled={disabled}
            />
          </FormField>

          <FormField label="Keywords (optional)" htmlFor="seo-keywords">
            <KeywordInput
              id="seo-keywords"
              value={value.keywords}
              onChange={(keywords) => onChange({ ...value, keywords })}
              disabled={disabled}
            />
          </FormField>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDoneEditing}
              disabled={disabled}
            >
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
