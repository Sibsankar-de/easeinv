"use client";

import * as React from "react";
import Image, { type ImageProps } from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StoreImageProps = Omit<ImageProps, "src" | "fill" | "onError" | "unoptimized"> & {
  src?: string | null;
};

/** Fills its container, and shows a quiet placeholder when the picture is missing or fails to load. */
export function StoreImage({ src, alt, className, ...props }: StoreImageProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  if (!src || src === failedSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground/40"
      >
        <ImageIcon aria-hidden strokeWidth={1.25} className="size-1/4 min-w-4 max-w-12" />
      </div>
    );
  }

  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      fill
      unoptimized
      onError={() => setFailedSrc(src)}
      className={cn("object-cover", className)}
    />
  );
}
