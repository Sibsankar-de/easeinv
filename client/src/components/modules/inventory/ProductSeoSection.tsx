"use client";

import { useState } from "react";
import { Globe, Plus, RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-layout";
import { Input } from "@/components/ui/input";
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
  const [keywordInput, setKeywordInput] = useState("");

  const effectiveTitle = value.title || defaultTitle;
  const effectiveDescription = value.description || defaultDescription;

  const addKeyword = (raw?: string) => {
    const kw = (raw ?? keywordInput).trim();
    if (!kw) return;
    const exists = value.keywords.some(
      (k) => k.toLowerCase() === kw.toLowerCase(),
    );
    if (!exists) {
      onChange({ ...value, keywords: [...value.keywords, kw] });
    }
    setKeywordInput("");
  };

  const removeKeyword = (index: number) => {
    onChange({
      ...value,
      keywords: value.keywords.filter((_, idx) => idx !== index),
    });
  };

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
            <div className="space-y-2">
              {value.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {value.keywords.map((kw, idx) => (
                    <Badge
                      key={`${kw}-${idx}`}
                      variant="secondary"
                      className="gap-1 rounded-md px-2 py-0.5 text-xs"
                    >
                      <span>{kw}</span>
                      <button
                        type="button"
                        onClick={() => removeKeyword(idx)}
                        disabled={disabled}
                        aria-label={`Remove keyword ${kw}`}
                        className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  id="seo-keywords"
                  placeholder="Type a keyword and press Enter"
                  value={keywordInput}
                  onValueChange={(val) => {
                    if (val.endsWith(",")) {
                      addKeyword(val.slice(0, -1));
                      return;
                    }
                    setKeywordInput(val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addKeyword();
                    }
                  }}
                  disabled={disabled}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => addKeyword()}
                  disabled={disabled || !keywordInput.trim()}
                >
                  <Plus className="size-4" />
                  Add
                </Button>
              </div>
            </div>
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
