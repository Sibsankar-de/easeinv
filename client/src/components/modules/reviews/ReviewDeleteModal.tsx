"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/button";
import { Modal, ModalFooter, ModalHeader } from "@/components/ui/modal";
import {
  deleteReviewThunk,
  fetchReviewSummaryThunk,
  invalidateReviewPages,
} from "@/store/features/reviewSlice";
import { AppDispatch } from "@/store/store";
import { ProductReviewDto } from "@/types/dto/reviewDto";
import { toast } from "@/utils/toast";

interface ReviewDeleteModalProps {
  openState: boolean;
  onClose: () => void;
  storeId: string;
  review: ProductReviewDto | null;
}

export const ReviewDeleteModal = ({
  openState,
  onClose,
  storeId,
  review,
}: ReviewDeleteModalProps) => {
  const dispatch = useDispatch<AppDispatch>();
  const [isDeleting, setIsDeleting] = useState(false);

  if (!review) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const action = await dispatch(
        deleteReviewThunk({ storeId, reviewId: review.id }),
      );
      if (deleteReviewThunk.fulfilled.match(action)) {
        toast.success("Review deleted");
        dispatch(invalidateReviewPages());
        dispatch(fetchReviewSummaryThunk({ storeId }));
        onClose();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      openState={openState}
      onClose={onClose}
      className="sm:max-w-md"
      header={
        <ModalHeader
          title="Delete review"
          subtitle={`Remove the review by ${review.customerName} for ${review.productName}.`}
          icon={<Trash2 className="size-4 text-destructive" />}
        />
      }
      footer={
        <ModalFooter>
          <Button variant="outline" onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleDelete}
            loading={isDeleting}
            loadingMessage="Deleting..."
          >
            Delete review
          </Button>
        </ModalFooter>
      }
    >
      <p className="text-sm text-muted-foreground">
        This action cannot be undone. The product&apos;s average rating and
        review count will be recalculated automatically.
      </p>
    </Modal>
  );
};
