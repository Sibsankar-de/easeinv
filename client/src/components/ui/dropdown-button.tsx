"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import {
  ButtonGroup,
  ButtonGroupSeparator,
} from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem as UIDropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button, ButtonType } from "@/components/ui/button";
import { cn } from "@/utils/cn";

export interface DropdownMenuItem {
  key?: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  onClick?: (e?: React.MouseEvent) => void;
  disabled?: boolean;
  destructive?: boolean;
}

export interface DropdownButtonProps extends ButtonType {
  items: DropdownMenuItem[];
  secondaryVariant?: ButtonType["variant"];
  dropdownClassName?: string;
  placement?: "top" | "bottom";
}

/**
 * Split button: main action + chevron menu of related actions.
 * Built from shadcn `ButtonGroup` + `DropdownMenu`.
 */
export const DropdownButton: React.FC<DropdownButtonProps> = ({
  children,
  onClick,
  items,
  variant = "primary",
  secondaryVariant,
  disabled = false,
  loading = false,
  loadingMessage,
  className,
  dropdownClassName,
  placement = "bottom",
  tooltip,
  ...props
}) => {
  const [open, setOpen] = React.useState(false);
  const menuVariant = secondaryVariant || variant;
  const filled = menuVariant !== "outline" && menuVariant !== "ghost";

  return (
    <ButtonGroup className={cn("items-stretch", className)}>
      <Button
        variant={variant}
        disabled={disabled}
        loading={loading}
        loadingMessage={loadingMessage}
        onClick={(e) => (onClick ? onClick(e) : setOpen((p) => !p))}
        tooltip={tooltip}
        className="flex-1 justify-center"
        {...props}
      >
        {children}
      </Button>
      {filled && (
        <ButtonGroupSeparator className="my-0 bg-primary-foreground/25" />
      )}
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          disabled={disabled || loading}
          render={
            <Button
              variant={menuVariant}
              size="icon"
              aria-label="More options"
            />
          }
        >
          <ChevronDown
            className={cn("transition-transform", open && "rotate-180")}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={placement}
          align="end"
          className={cn("w-56", dropdownClassName)}
        >
          {items.map((item, idx) => (
            <UIDropdownMenuItem
              key={item.key || idx}
              disabled={item.disabled}
              variant={item.destructive ? "destructive" : "default"}
              onClick={(e) => item.onClick?.(e as React.MouseEvent)}
            >
              {item.icon}
              {item.label}
            </UIDropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  );
};
