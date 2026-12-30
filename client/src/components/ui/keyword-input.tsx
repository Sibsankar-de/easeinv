"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface KeywordInputProps {
  id: string;
  value: string[];
  onChange: (keywords: string[]) => void;
  disabled?: boolean;
}

export const KeywordInput = ({
  id,
  value,
  onChange,
  disabled = false,
}: KeywordInputProps) => {
  const [draft, setDraft] = useState("");

  const addKeyword = (raw: string) => {
    const keyword = raw.trim();
    if (!keyword) return;
    const exists = value.some(
      (k) => k.toLowerCase() === keyword.toLowerCase(),
    );
    if (!exists) onChange([...value, keyword]);
    setDraft("");
  };

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((keyword, index) => (
            <Badge
              key={`${keyword}-${index}`}
              variant="secondary"
              className="gap-1 rounded-md px-2 py-0.5 text-xs"
            >
              <span>{keyword}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                disabled={disabled}
                aria-label={`Remove keyword ${keyword}`}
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
          id={id}
          placeholder="Type a keyword and press Enter"
          value={draft}
          onValueChange={(val) => {
            if (val.endsWith(",")) {
              addKeyword(val.slice(0, -1));
              return;
            }
            setDraft(val);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addKeyword(draft);
            }
          }}
          disabled={disabled}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => addKeyword(draft)}
          disabled={disabled || !draft.trim()}
        >
          <Plus className="size-4" />
          Add
        </Button>
      </div>
    </div>
  );
};
