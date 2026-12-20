"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Eye,
  MessageSquare,
  Package,
  ShoppingBag,
  Star,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { createColumnHelper, SortingState } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricCard, MetricGrid } from "@/components/ui/metric-card";
import { Progress } from "@/components/ui/progress";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StarRating } from "@/components/ui/star-rating";
import { pageLimits } from "@/constants/pageLimits";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  fetchReviewListThunk,
  fetchReviewSummaryThunk,
  invalidateReviewPages,
  selectReviewState,
} from "@/store/features/reviewSlice";
import { AppDispatch } from "@/store/store";
import { ProductReviewDto } from "@/types/dto/reviewDto";
import { SelectOptionType } from "@/types/SelectType";
import { formatDateStr } from "@/utils/formatDate";
import { getTableSearchDebounceTime } from "@/utils/get-debounce";
import { ReviewDeleteModal } from "./ReviewDeleteModal";
import { ReviewDetailModal } from "./ReviewDetailModal";

const ratingFilterOptions: SelectOptionType[] = [
  { key: "all", value: "All ratings" },
  { key: "5", value: "5 stars" },
  { key: "4", value: "4 stars" },
  { key: "3", value: "3 stars" },
  { key: "2", value: "2 stars" },
  { key: "1", value: "1 star" },
];

const RATING_LEVELS: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];

const columnHelper = createColumnHelper<ProductReviewDto>();

export const ReviewsDashboard = () => {
  const { storeId } = useStoreNavigation();
  const dispatch = useDispatch<AppDispatch>();

  const {
    data: { reviewPagedData, summary },
    status,
    summaryStatus,
  } = useSelector(selectReviewState);

  const [ratingFilter, setRatingFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const debounceCtx = useRef({ lastInputAt: 0, lastValueLength: 0 });
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: pageLimits.REVIEW_LIST,
  });
  const [sorting, setSorting] = useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);

  const [selectedReview, setSelectedReview] = useState<ProductReviewDto | null>(
    null,
  );
  const [reviewToDelete, setReviewToDelete] = useState<ProductReviewDto | null>(
    null,
  );

  useEffect(() => {
    if (!storeId) return;
    dispatch(fetchReviewSummaryThunk({ storeId }));
  }, [storeId, dispatch]);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed === debouncedSearchTerm) return;

    const delay = getTableSearchDebounceTime(searchTerm, debounceCtx.current);
    const handler = setTimeout(() => {
      setDebouncedSearchTerm(trimmed);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
      dispatch(invalidateReviewPages());
    }, delay);

    return () => clearTimeout(handler);
  }, [searchTerm, debouncedSearchTerm, dispatch]);

  const currentPage = pagination.pageIndex + 1;

  const pageData = useMemo(
    () => reviewPagedData.pages[currentPage]?.docs || [],
    [reviewPagedData, currentPage],
  );

  useEffect(() => {
    if (!storeId || reviewPagedData.pages[currentPage]) return;

    const sortField = sorting[0]?.id === "rating" ? "rating" : "createdAt";
    const sortOrder = sorting[0]?.desc ? "desc" : "asc";
    const parsedRating =
      ratingFilter === "all" ? undefined : Number(ratingFilter);

    dispatch(
      fetchReviewListThunk({
        storeId,
        page: currentPage,
        limit: pagination.pageSize,
        rating: parsedRating,
        query: debouncedSearchTerm || undefined,
        sortBy: sortField,
        sortOrder,
      }),
    );
  }, [
    storeId,
    currentPage,
    pagination.pageSize,
    ratingFilter,
    debouncedSearchTerm,
    sorting,
    reviewPagedData.pages,
    dispatch,
  ]);

  const columns = useMemo(
    () => [
      columnHelper.accessor("productName", {
        header: "Product",
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center gap-2.5 min-w-[180px]">
              {row.productThumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={row.productThumbnailUrl}
                  alt={row.productName}
                  className="size-9 rounded-lg border border-border object-cover shrink-0"
                />
              ) : (
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Package className="size-4" />
                </div>
              )}
              <div className="min-w-0">
                <span className="font-medium text-foreground truncate block max-w-[180px]">
                  {row.productName}
                </span>
                <span className="text-xs text-muted-foreground font-mono">
                  {row.productSku}
                </span>
              </div>
            </div>
          );
        },
      }),
      columnHelper.accessor("rating", {
        header: "Rating",
        cell: (info) => (
          <StarRating value={info.getValue()} size="sm" showValue />
        ),
      }),
      columnHelper.accessor("comment", {
        header: "Review",
        enableSorting: false,
        meta: { className: "min-w-[220px] max-w-sm whitespace-normal" },
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="space-y-0.5">
              {row.title && (
                <p className="text-sm font-medium text-foreground truncate">
                  {row.title}
                </p>
              )}
              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                {row.comment}
              </p>
            </div>
          );
        },
      }),
      columnHelper.accessor("customerName", {
        header: "Customer",
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="space-y-1">
              <div className="text-sm font-medium text-foreground">
                {row.customerName}
              </div>
              {row.isVerifiedPurchase && (
                <Badge variant="success" className="text-[11px]">
                  <BadgeCheck className="size-3" />
                  Verified
                </Badge>
              )}
            </div>
          );
        },
      }),
      columnHelper.accessor("orderNumber", {
        header: "Order",
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original;
          if (!row.orderId || !row.orderNumber) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <Link
              href={`/stores/${storeId}/orders/${row.orderId}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap"
            >
              <ShoppingBag className="size-3.5 opacity-70" />#{row.orderNumber}
            </Link>
          );
        },
      }),
      columnHelper.accessor("createdAt", {
        header: "Date",
        cell: (info) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDateStr(info.getValue()).dateStr}
          </span>
        ),
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        meta: { className: "text-right" },
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                variant="outline"
                size="icon-sm"
                tooltip="View review"
                onClick={() => setSelectedReview(row)}
              >
                <Eye className="size-4" />
              </Button>
              <Button
                variant="danger"
                size="icon-sm"
                tooltip="Delete review"
                onClick={() => setReviewToDelete(row)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          );
        },
      }),
    ],
    [storeId],
  );

  const totalReviews = summary?.totalReviews ?? 0;
  const averageRating = summary?.averageRating ?? 0;
  const fiveStarCount = summary?.ratingBreakdown[5] ?? 0;
  const positiveCount =
    (summary?.ratingBreakdown[5] ?? 0) + (summary?.ratingBreakdown[4] ?? 0);
  const positivePercent =
    totalReviews > 0 ? Math.round((positiveCount / totalReviews) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <MetricGrid columns={2} className="h-full">
            <MetricCard
              label="Average Rating"
              value={totalReviews > 0 ? `${averageRating.toFixed(2)} / 5` : "—"}
              helper="Overall average across all submitted product reviews"
              icon={Star}
              tone="warning"
            />
            <MetricCard
              label="Total Reviews"
              value={String(totalReviews)}
              helper="Verified reviews collected from completed orders"
              icon={MessageSquare}
              tone="primary"
            />
            <MetricCard
              label="Positive Sentiment"
              value={totalReviews > 0 ? `${positivePercent}%` : "—"}
              helper="Share of reviews rated 4 or 5 stars"
              icon={ThumbsUp}
              tone="success"
            />
            <MetricCard
              label="5-Star Reviews"
              value={String(fiveStarCount)}
              helper="Highest-rated customer feedback entries"
              icon={BadgeCheck}
              tone="info"
            />
          </MetricGrid>
        </div>

        <Card className="h-full">
          <CardHeader className="border-b">
            <CardTitle>Rating Breakdown</CardTitle>
            <CardDescription>
              Distribution across 1 to 5 stars
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-center gap-2">
            {summaryStatus === "loading" && !summary ? (
              <div className="space-y-3">
                {RATING_LEVELS.map((level) => (
                  <Skeleton key={level} className="h-5 w-full" />
                ))}
              </div>
            ) : (
              RATING_LEVELS.map((level) => {
                const count = summary?.ratingBreakdown[level] ?? 0;
                const percent =
                  totalReviews > 0
                    ? Math.round((count / totalReviews) * 100)
                    : 0;
                const isActive = ratingFilter === String(level);

                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={isActive}
                    className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/70 ${
                      isActive ? "bg-accent text-accent-foreground" : ""
                    }`}
                    onClick={() => {
                      const next = isActive ? "all" : String(level);
                      setRatingFilter(next);
                      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                      dispatch(invalidateReviewPages());
                    }}
                  >
                    <span className="flex w-9 shrink-0 items-center gap-1 text-xs font-medium tabular-nums">
                      <span>{level}</span>
                      <Star className="size-3.5 fill-warning text-warning" />
                    </span>
                    <Progress
                      value={percent}
                      className="min-w-0 flex-1 [&_[data-slot=progress-track]]:h-2"
                    />
                    <span className="w-8 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:w-80">
            <SearchInput
              placeholder="Search product, customer, or comment..."
              value={searchTerm}
              onValueChange={(val) => setSearchTerm(val)}
            />
          </div>

          <div className="w-full sm:w-44">
            <Select
              options={ratingFilterOptions}
              value={ratingFilter}
              onChange={(val) => {
                setRatingFilter(val);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                dispatch(invalidateReviewPages());
              }}
              className="w-full"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={pageData}
          isLoading={status === "loading"}
          enableRowSelection={false}
          pageCount={reviewPagedData.totalPages}
          pagination={pagination}
          onPaginationChange={(updater) => {
            const next =
              typeof updater === "function" ? updater(pagination) : updater;
            if (next.pageSize !== pagination.pageSize) {
              dispatch(invalidateReviewPages());
              setPagination({ ...next, pageIndex: 0 });
            } else {
              setPagination(next);
            }
          }}
          sorting={sorting}
          onSortingChange={(updater) => {
            const nextState =
              typeof updater === "function" ? updater(sorting) : updater;
            setSorting(nextState);
            setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            dispatch(invalidateReviewPages());
          }}
          emptyState={
            <EmptyState
              icon={<Star className="size-8 text-muted-foreground/80" />}
              title="No reviews found"
              description={
                debouncedSearchTerm || ratingFilter !== "all"
                  ? "Try adjusting your search or rating filter."
                  : "Reviews submitted from completed order links will appear here."
              }
            />
          }
        />
      </div>

      <ReviewDetailModal
        openState={Boolean(selectedReview)}
        onClose={() => setSelectedReview(null)}
        storeId={storeId}
        review={selectedReview}
        onRequestDelete={(review) => setReviewToDelete(review)}
      />

      <ReviewDeleteModal
        openState={Boolean(reviewToDelete)}
        onClose={() => setReviewToDelete(null)}
        storeId={storeId}
        review={reviewToDelete}
      />
    </div>
  );
};
