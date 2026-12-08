import React from "react";
import Link from "next/link";
import { cn } from "@/utils/cn";

export interface TextLinkProps extends React.ComponentPropsWithoutRef<
  typeof Link
> {
  className?: string;
  children: React.ReactNode;
}

export const TextLink = React.forwardRef<HTMLAnchorElement, TextLinkProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <Link
        ref={ref}
        className={cn(
          "text-sm font-medium text-primary underline-offset-4 hover:underline",
          "transition-colors cursor-pointer select-none",
          className,
        )}
        {...props}
      >
        {children}
      </Link>
    );
  },
);
