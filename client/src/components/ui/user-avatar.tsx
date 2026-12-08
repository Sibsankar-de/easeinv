"use client";

import { useSelector } from "react-redux";
import { User } from "lucide-react";
import {
  Avatar as UIAvatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { selectUserSate } from "@/store/features/userSlice";
import { cn } from "@/utils/cn";

type AvatarProps = {
  src?: string;
  userName?: string;
  className?: string;
  fallbackClass?: string;
  /** Pixel size; defaults to 48. */
  size?: number;
};

function getAvatarFallback(name: string): string {
  if (!name) return "";
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return words[0].slice(0, 2).toUpperCase();
}

/** User avatar (shadcn `Avatar`). Falls back to the signed-in user. */
export const UserAvatar = ({
  src,
  userName,
  className,
  size = 48,
  fallbackClass,
}: AvatarProps) => {
  const user = useSelector(selectUserSate).data;
  const name = userName || user?.userName;
  const image = src || user?.avatar;

  return (
    <UIAvatar
      className={cn("size-12", className)}
      style={{ width: size, height: size }}
    >
      {image && <AvatarImage src={image} alt={name ?? "Avatar"} />}
      <AvatarFallback
        className={cn(
          "bg-primary/10 font-semibold text-primary",
          fallbackClass,
        )}
        style={{ fontSize: Math.max(10, Math.round(size * 0.36)) }}
      >
        {name ? (
          getAvatarFallback(name)
        ) : (
          <User className="size-[55%]" aria-hidden />
        )}
      </AvatarFallback>
    </UIAvatar>
  );
};
