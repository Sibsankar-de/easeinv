"use client";

import { InputGroupText } from "@/components/ui/input-group";
import { Input, InputType } from "@/components/ui/input";

interface SecondaryInputType extends InputType {
  /** Unit/suffix shown inside the field (e.g. "%", "days"). */
  field?: string;
}

/** Numeric input with an inline trailing unit (shadcn InputGroup addon). */
export const SecondaryInput = ({ field, ...props }: SecondaryInputType) => {
  return (
    <Input
      type="number"
      suffix={field ? <InputGroupText>{field}</InputGroupText> : undefined}
      {...props}
    />
  );
};
