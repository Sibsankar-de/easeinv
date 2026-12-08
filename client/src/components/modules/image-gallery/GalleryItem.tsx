import React from "react";
import Image from "next/image";
import { cn } from "@/utils/cn";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";
import { GalleryImageDto } from "@/types/dto/galleryImageDto";

interface GalleryItemProps {
  image: GalleryImageDto;
  isSelected: boolean;
  onSelect: (image: GalleryImageDto) => void;
}

export const GalleryItem: React.FC<GalleryItemProps> = ({
  image,
  isSelected,
  onSelect,
}) => {
  return (
    <div
      className={cn(
        `group relative cursor-pointer rounded-md overflow-hidden border-2 transition-all`,
        isSelected
          ? "border-primary"
          : "border-transparent hover:border-border",
      )}
      onClick={() => onSelect(image)}
    >
      <div className="aspect-square relative">
        <Image
          src={image.url}
          alt={image.name}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        <Checkbox
          className={cn(
            "absolute top-1 right-1",
            !isSelected && "hidden group-hover:flex",
          )}
          checked={isSelected}
          onCheckedChange={() => onSelect(image)}
        />
      </div>
      <div className="p-2 border-t border-border">
        <Tooltip>
          <TooltipTrigger
            render={
              <p className="line-clamp-1 text-center text-xs text-muted-foreground" />
            }
          >
            {image.name}
          </TooltipTrigger>
          <TooltipContent side="bottom">{image.name}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
};
