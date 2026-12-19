import React, { useId } from "react";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { ToggleButton } from "@/components/ui/toggle-button";
import { IconTooltip } from "@/components/ui/icon-tooltip";
import { cn } from "@/utils/cn";

/**
 * Settings row: title + description on the left, switch on the right.
 * Built on shadcn `Field` (horizontal) — clicking anywhere toggles the switch.
 */
export const LineToggle = ({
  id,
  title,
  subTitle,
  labelProps = {},
  toggleProps = {},
  info,
}: {
  id: string;
  title: string;
  subTitle?: React.ReactNode;
  info?: string;
  labelProps?: { className?: string };
  toggleProps?: React.ComponentProps<typeof ToggleButton>;
}) => {
  const generatedId = useId();
  const controlId = id || generatedId;
  return (
    <FieldLabel
      htmlFor={controlId}
      className={cn(
        "w-full rounded-lg p-3 font-normal transition-colors hover:bg-muted/60",
        labelProps?.className,
      )}
    >
      <Field orientation="horizontal" className="items-center justify-between gap-6">
        <FieldContent>
          <FieldTitle className="flex items-center gap-2">
            {title}
            {info && <IconTooltip tooltip={info} />}
          </FieldTitle>
          {subTitle && <FieldDescription>{subTitle}</FieldDescription>}
        </FieldContent>
        <ToggleButton id={controlId} {...toggleProps} />
      </Field>
    </FieldLabel>
  );
};
