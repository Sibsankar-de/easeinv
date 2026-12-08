import React from "react";
import { Card as UICard } from "@/components/ui/card";
import { cn } from "@/utils/cn";

/** Plain padded surface (shadcn `Card` without slots). */
export const PrimaryBox = ({
  children,
  className,
  ...props
}: {
  children: React.ReactNode;
} & React.ComponentProps<"div">) => {
  return (
    <UICard className={cn("block overflow-visible p-6", className)} {...props}>
      {children}
    </UICard>
  );
};
