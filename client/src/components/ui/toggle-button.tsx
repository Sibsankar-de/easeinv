"use client";

import React, { useId } from "react";
import { Switch } from "@/components/ui/switch";

interface ToggleButtonProps {
  isActive?: boolean;
  onChange?: (isActive: boolean) => void;
  disabled?: boolean;
  name?: string;
  id?: string;
  size?: "sm" | "default";
}

/** On/off control — shadcn `Switch`. */
export const ToggleButton = ({
  isActive = false,
  onChange,
  disabled = false,
  name,
  id,
  size = "default",
}: ToggleButtonProps) => {
  const generatedId = useId();
  return (
    <Switch
      id={id || generatedId}
      name={name}
      size={size}
      checked={isActive}
      disabled={disabled}
      onCheckedChange={(checked) => onChange?.(checked)}
    />
  );
};
