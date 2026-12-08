"use client";

import { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  selectNotificationState,
  fetchNotificationsThunk,
  markNotificationReadThunk,
  markAllNotificationsReadThunk,
  deleteNotificationThunk,
} from "@/store/features/notificationSlice";
import { NotificationItem } from "./NotificationItem";
import { NotificationDto } from "@/types/dto/notificationDto";
import { X, CheckCheck, RotateCw, BellOff } from "lucide-react";
import { cn } from "@/utils/cn";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

interface NotificationPaneProps {
  isOpen: boolean;
  onClose: () => void;
}

type TabType = "all" | "unread" | "read";

export function NotificationPane({ isOpen, onClose }: NotificationPaneProps) {
  const dispatch = useDispatch<any>();
  const { docs, unreadCount, hasNextPage, page, status } = useSelector(
    selectNotificationState,
  );

  const [activeTab, setActiveTab] = useState<TabType>("all");
  const [loadingMore, setLoadingMore] = useState(false);

  // Fetch a fresh list whenever the pane opens.
  useEffect(() => {
    if (isOpen) dispatch(fetchNotificationsThunk({ page: 1 }));
  }, [isOpen, dispatch]);

  const handleMarkRead = (id: string) => {
    dispatch(markNotificationReadThunk(id));
  };

  const handleMarkAllRead = () => {
    if (unreadCount > 0) {
      dispatch(markAllNotificationsReadThunk());
    }
  };

  const handleDelete = (id: string) => {
    dispatch(deleteNotificationThunk(id));
  };

  const handleRefresh = () => {
    dispatch(fetchNotificationsThunk({ page: 1 }));
  };

  const handleLoadMore = async () => {
    if (!hasNextPage || loadingMore) return;
    setLoadingMore(true);
    await dispatch(fetchNotificationsThunk({ page: page + 1 }));
    setLoadingMore(false);
  };

  // Filter notifications based on tab
  const filteredDocs = docs.filter((doc: NotificationDto) => {
    if (activeTab === "unread") return !doc.isRead;
    if (activeTab === "read") return doc.isRead;
    return true;
  });

  const tabs: { id: TabType; label: string; count?: number }[] = [
    { id: "all", label: "All", count: docs.length },
    { id: "unread", label: "Unread", count: unreadCount },
    { id: "read", label: "Read" },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 p-0 sm:max-w-md"
      >
        {/* Header */}
        <SheetHeader className="flex-row items-center justify-between gap-2 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <SheetTitle className="text-base font-semibold">Notifications</SheetTitle>
            {unreadCount > 0 && <Badge variant="primary">{unreadCount} new</Badge>}
          </div>
          <SheetDescription className="sr-only">
            Store, invoice and stock activity
          </SheetDescription>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleRefresh}
              tooltip="Refresh"
              aria-label="Refresh notifications"
            >
              <RotateCw className={cn(status === "loading" && "animate-spin")} />
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAllRead}
                className="text-primary hover:text-primary"
              >
                <CheckCheck />
                <span className="hidden sm:inline">Mark all read</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label="Close notifications"
            >
              <X />
            </Button>
          </div>
        </SheetHeader>

        {/* Filter tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as TabType)}
          className="border-b px-4 py-2.5"
        >
          <TabsList className="w-full">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="gap-1.5">
                {tab.label}
                {!!tab.count && (
                  <span className="rounded-full bg-muted-foreground/15 px-1.5 text-[10px] font-semibold tabular-nums">
                    {tab.count}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {status === "loading" && docs.length === 0 ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex gap-3 rounded-xl border p-3.5">
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-1/3" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3.5 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredDocs.length === 0 ? (
            <EmptyState
              icon={<BellOff />}
              title={
                activeTab === "unread"
                  ? "No unread notifications"
                  : "No notifications yet"
              }
              description={
                activeTab === "unread"
                  ? "You're all caught up! Check back later for new activity."
                  : "When store, invoice, or stock updates happen, notifications will appear here."
              }
              className="h-72"
            />
          ) : (
            <>
              {filteredDocs.map((notification: NotificationDto) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkRead={handleMarkRead}
                  onDelete={handleDelete}
                  onClosePane={onClose}
                />
              ))}

              {hasNextPage && activeTab === "all" && (
                <Button
                  variant="outline"
                  onClick={handleLoadMore}
                  loading={loadingMore}
                  loadingMessage="Loading…"
                  className="w-full border-dashed text-muted-foreground"
                >
                  Load earlier notifications
                </Button>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
