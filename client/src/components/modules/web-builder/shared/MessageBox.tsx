"use client";

import { KeyboardEvent, ReactNode, Ref } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { cn } from "@/utils/cn";

/** Text box with an optional footer. Enter submits, Shift + Enter adds a line. */
export function MessageBox({
  ref,
  autoFocus,
  inputClassName,
  value,
  onChange,
  onSubmit,
  label,
  placeholder,
  maxLength,
  footer,
}: {
  ref?: Ref<HTMLTextAreaElement>;
  autoFocus?: boolean;
  inputClassName?: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  label: string;
  placeholder: string;
  maxLength: number;
  footer?: ReactNode;
}) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    onSubmit();
  };

  return (
    <InputGroup className="rounded-xl bg-card">
      <InputGroupTextarea
        ref={ref}
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={maxLength}
        aria-label={label}
        placeholder={placeholder}
        className={cn("max-h-48 w-full px-4 pt-3", inputClassName)}
      />
      {footer && <InputGroupAddon align="block-end">{footer}</InputGroupAddon>}
    </InputGroup>
  );
}
