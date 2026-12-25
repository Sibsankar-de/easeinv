"use client";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Modal, ModalHeader } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { AppDispatch } from "@/store/store";
import {
  deleteCollectionThunk,
  selectCollectionState,
} from "@/store/features/collectionSlice";
import { CollectionDto } from "@/types/dto/collectionDto";
import { toast } from "@/utils/toast";

export interface CollectionDeleteModalProps {
  openState: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  collection: CollectionDto | null;
}

export function CollectionDeleteModal({
  openState,
  onClose,
  onSuccess,
  collection,
}: CollectionDeleteModalProps) {
  const { storeId } = useStoreNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const { deleteStatus } = useSelector(selectCollectionState);
  const [confInput, setConfInput] = useState("");

  const confirmationLine = collection?.name
    ? `collections/${collection.name}`
    : "";
  const isDeleting = deleteStatus === "loading";

  const handleDelete = () => {
    if (!collection) return;
    if (confInput !== confirmationLine) {
      toast.warn("Please enter the confirmation line correctly.");
      return;
    }

    dispatch(deleteCollectionThunk({ storeId, id: collection.id }))
      .unwrap()
      .then(() => {
        toast.success("Collection deleted successfully!");
        setConfInput("");
        onSuccess?.();
        onClose();
      });
  };

  const handleClose = () => {
    setConfInput("");
    onClose();
  };

  return (
    <Modal
      openState={openState}
      onClose={handleClose}
      className="w-[90vw] space-y-4 p-4 sm:w-xl"
      header={<ModalHeader title="Delete Collection" />}
    >
      <p className="text-sm text-foreground/80">
        This action will permanently delete the collection{" "}
        <span className="font-semibold text-foreground">
          &ldquo;{collection?.name}&rdquo;
        </span>
        . Products in this collection will not be deleted.
      </p>

      <div className="mb-4 space-y-1.5">
        <Label>
          Type{" "}
          <span className="font-semibold text-destructive">
            {confirmationLine}
          </span>{" "}
          for confirmation.
        </Label>
        <Input
          placeholder={confirmationLine}
          onValueChange={setConfInput}
          value={confInput}
          isInvalid={confInput.length > 0 && confInput !== confirmationLine}
          disabled={isDeleting}
        />
      </div>

      <div className="mt-6 flex items-center justify-end gap-3">
        <Button variant="outline" onClick={handleClose} disabled={isDeleting}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={handleDelete}
          disabled={isDeleting || confInput !== confirmationLine}
          loading={isDeleting}
        >
          Confirm Delete
        </Button>
      </div>
    </Modal>
  );
}
