"use client";

import React from "react";
import { NotificationDto } from "@/types/dto/notificationDto";
import {
  formatRelativeTime,
  getNotificationMeta,
  getNotificationNavigation,
} from "@/utils/notificationHelpers";
import { Check, Trash2, ExternalLink } from "lucide-react";
import { useAppRouter as useRouter } from "@/hooks/useAppRouter";
import { cn } from "@/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface NotificationItemProps {
  notification: NotificationDto;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  onClosePane?: () => void;
}

export function NotificationItem({
  notification,
  onMarkRead,
  onDelete,
  onClosePane,
}: NotificationItemProps) {
  const router = useRouter();
  const meta = getNotificationMeta(notification.type);
  const IconComponent = meta.icon;
  const navPath = getNotificationNavigation(
    notification.type,
    notification.metadata,
  );

  const handleClick = () => {
    if (!notification.isRead) {
      onMarkRead(notification.id);
    }
    if (navPath) {
      router.push(navPath);
      if (onClosePane) onClosePane();
    }
  };

  return (
    <div
      onClick={handleClick}
      className={cn(
        "group relative flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer select-none",
        notification.isRead
          ? "bg-card border-border hover:bg-muted/50 hover:border-border"
          : "bg-accent/50 border-primary/15 hover:bg-accent",
      )}
    >
      {/* Unread indicator dot */}
      {!notification.isRead && (
        <span className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-primary" />
      )}

      {/* Icon Avatar Container */}
      <div className="relative shrink-0 mt-0.5">
        <div
          className={cn(
            "flex size-9 items-center justify-center rounded-lg border",
            meta.iconBg,
            meta.iconColor,
            meta.borderColor,
          )}
        >
          <IconComponent className="size-4" />
        </div>
      </div>

      {/* Content Container */}
      <div className="flex-1 min-w-0 pr-3">
        <div className="flex items-center gap-2 mb-1">
          <Badge variant={meta.badgeVariant} className="h-4.5 px-1.5 text-[10px]">
            {meta.badgeLabel}
          </Badge>
          <span className="text-[11px] text-muted-foreground/80 font-normal">
            {formatRelativeTime(notification.createdAt)}
          </span>
        </div>

        <h4
          className={cn(
            "text-sm font-semibold truncate leading-snug flex items-center gap-1.5",
            notification.isRead ? "text-foreground" : "text-foreground font-bold",
          )}
        >
          <span>{notification.title}</span>
          {navPath && (
            <ExternalLink className="w-3 h-3 text-muted-foreground/80 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          )}
        </h4>

        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed">
          {notification.message}
        </p>

        {/* Quick Action buttons */}
        <div className="flex items-center gap-2 mt-2.5 pt-1.5 border-t border-border/60 opacity-90 group-hover:opacity-100 transition-opacity">
          {!notification.isRead && (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onMarkRead(notification.id);
              }}
              className="min-h-7 px-2 text-xs text-primary hover:text-primary"
            >
              <Check />
              <span>Mark read</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(notification.id);
            }}
            className="ml-auto min-h-7 px-2 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 />
            <span>Delete</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
