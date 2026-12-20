"use client";

import Link from "next/link";
import {
  BadgeCheck,
  MessageSquareQuote,
  Package,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { Separator } from "@/components/ui/separator";
import { StarRating } from "@/components/ui/star-rating";
import { ProductReviewDto } from "@/types/dto/reviewDto";
import { formatDateStr } from "@/utils/formatDate";

interface ReviewDetailModalProps {
  openState: boolean;
  onClose: () => void;
  storeId: string;
  review: ProductReviewDto | null;
  onRequestDelete: (review: ProductReviewDto) => void;
}

export const ReviewDetailModal = ({
  openState,
  onClose,
  storeId,
  review,
  onRequestDelete,
}: ReviewDetailModalProps) => {
  if (!review) return null;

  const formattedDate = formatDateStr(review.createdAt).dateStr;

  return (
    <Modal
      openState={openState}
      onClose={onClose}
      className="sm:max-w-lg"
      header={
        <ModalHeader
          title="Review details"
          subtitle={`Submitted by ${review.customerName} on ${formattedDate}`}
          icon={<MessageSquareQuote className="size-4" />}
        />
      }
      footer={
        <ModalFooter>
          <Button
            variant="danger"
            onClick={() => {
              onClose();
              onRequestDelete(review);
            }}
          >
            <Trash2 className="size-4" />
            Delete review
          </Button>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </ModalFooter>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {review.productThumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={review.productThumbnailUrl}
                alt={review.productName}
                className="size-12 rounded-lg border border-border object-cover shrink-0"
              />
            ) : (
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Package className="size-5" />
              </div>
            )}
            <div className="min-w-0">
              <Link
                href={`/stores/${storeId}/inventory/product/${review.productId}/edit`}
                className="font-medium text-foreground hover:text-primary hover:underline truncate block"
              >
                {review.productName}
              </Link>
              <p className="text-xs text-muted-foreground font-mono">
                {review.productSku}
              </p>
            </div>
          </div>

          {review.isVerifiedPurchase && (
            <Badge variant="success" className="shrink-0">
              <BadgeCheck className="size-3" />
              Verified
            </Badge>
          )}
        </div>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <StarRating value={review.rating} size="md" showValue />
            {review.orderId && review.orderNumber && (
              <Link
                href={`/stores/${storeId}/orders/${review.orderId}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <ShoppingBag className="size-3.5" />
                Order #{review.orderNumber}
              </Link>
            )}
          </div>

          {review.title && (
            <h3 className="text-sm font-semibold text-foreground">
              {review.title}
            </h3>
          )}

          <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed rounded-lg bg-muted/50 p-3 border border-border">
            {review.comment}
          </p>
        </div>
      </div>
    </Modal>
  );
};
