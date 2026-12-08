"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal, ModalHeader } from "@/components/ui/modal";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  deleteProductThunk,
  selectInventoryState,
} from "@/store/features/inventorySlice";
import { ProductDto } from "@/types/dto/productDto";
import { X } from "lucide-react";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "@/utils/toast";

export function ProductDeleteModal({
  openState,
  onClose,
  product,
}: {
  openState: boolean;
  onClose: () => void;
  product: ProductDto;
}) {
  const { storeId } = useStoreNavigation();
  const dispatch = useDispatch();
  const { deleteStatus } = useSelector(selectInventoryState);

  const [confInput, setConfInpt] = useState("");

  const confirmationLine = `products/${product?.name}`;
  const isDeleting = deleteStatus === "loading";

  const handleDelete = () => {
    if (confInput !== confirmationLine) {
      toast.warn("Please enter the confirmation line correctly");
      return;
    }

    dispatch(deleteProductThunk({ productId: product?.id, storeId }))
      .unwrap()
      .then(() => {
        toast.success("Product removed successfully!");
        onClose();
      });
  };

  return (
    <Modal
      openState={openState}
      onClose={onClose}
      className="p-4 space-y-4 w-[90vw] sm:w-[26rem]"
      header={<ModalHeader title="Delete Product" />}
    >
      <p>This action will delete the product permanently.</p>
      <div className="mb-6">
        <Label>
          Type{" "}
          <span className="text-destructive font-semibold">{confirmationLine}</span>{" "}
          for confirmation.
        </Label>
        <Input
          placeholder={confirmationLine}
          onValueChange={(e) => setConfInpt(e)}
          value={confInput}
          isInvalid={confInput.length > 0 && confInput !== confirmationLine}
          disabled={isDeleting}
        />
      </div>
      <div>
        <Button
          variant="danger"
          className="w-full justify-center"
          onClick={handleDelete}
          disabled={isDeleting || confInput !== confirmationLine}
          loading={isDeleting}
        >
          Confirm Delete!
        </Button>
      </div>
    </Modal>
  );
}
