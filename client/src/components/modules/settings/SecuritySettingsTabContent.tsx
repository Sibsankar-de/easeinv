"use client";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useAppRouter as useRouter } from "@/hooks/useAppRouter";
import { toast } from "@/utils/toast";
import { PrimaryBox } from "@/components/ui/primary-box";
import { Button } from "@/components/ui/button";
import { Modal, ModalHeader } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2 } from "lucide-react";
import {
  deleteStoreThunk,
  selectStoreState,
} from "@/store/features/storeSlice";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { TabContent } from "@/components/ui/tabs";

export const SecuritySettingsTabContent = () => {
  const dispatch = useDispatch();
  const router = useRouter();
  const { storeId } = useStoreNavigation();
  const [modalOpen, setModalOpen] = useState(false);
  const [confInput, setConfInput] = useState("");

  const storeState = useSelector(selectStoreState);
  const {
    data: { currentStore },
  } = useSelector(selectCurrentStoreState);

  const isDeleting = storeState.deleteStatus === "loading";
  const storeName = currentStore?.name || "";
  const confirmationLine = `delete/${storeName}`;

  const handleCloseModal = () => {
    setModalOpen(false);
    setConfInput("");
  };

  const handleDelete = () => {
    if (confInput !== confirmationLine) {
      toast.warn("Please enter the confirmation line correctly");
      return;
    }

    if (storeId) {
      dispatch(deleteStoreThunk(storeId))
        .unwrap()
        .then(() => {
          toast.success("Store deleted successfully!");
          setModalOpen(false);
          router.push("/profile");
        });
    }
  };

  return (
    <TabContent tabId="security" className="space-y-6">
      <PrimaryBox className="border-destructive/20 bg-destructive/5">
        <div className="flex flex-col gap-4">
          <div>
            <h3 className="text-lg font-semibold text-destructive mb-1 font-sans">
              Danger Zone
            </h3>
            <p className="text-sm text-muted-foreground font-sans">
              Permanently delete this store and all associated data including
              invoices, products, customers, and settings. This action is
              permanent and cannot be undone.
            </p>
          </div>
          <div>
            <Button
              variant="danger"
              className="gap-2"
              onClick={() => setModalOpen(true)}
            >
              <Trash2 className="w-4 h-4" />
              Delete Store
            </Button>
          </div>
        </div>
      </PrimaryBox>

      <Modal
        openState={modalOpen}
        onClose={handleCloseModal}
        className="space-y-6 p-4 w-[90vw] sm:w-lg"
        header={<ModalHeader title="Delete Store Permanently" />}
      >
        <p className="text-muted-foreground mb-6 font-sans">
          This action <strong className="text-destructive">cannot</strong> be
          undone. This will permanently delete the store{" "}
          <strong className="font-semibold">{storeName}</strong> and all of its
          associated records.
        </p>
        <div className="mb-6">
          <Label className="font-sans">
            Type{" "}
            <span className="text-destructive font-semibold">
              {confirmationLine}
            </span>{" "}
            for confirmation.
          </Label>
          <Input
            placeholder={confirmationLine}
            onValueChange={(e) => setConfInput(e)}
            value={confInput}
            isInvalid={confInput.length > 0 && confInput !== confirmationLine}
            disabled={isDeleting}
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button
            variant="outline"
            onClick={handleCloseModal}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={isDeleting || confInput !== confirmationLine}
            loading={isDeleting}
          >
            Delete Permanently
          </Button>
        </div>
      </Modal>
    </TabContent>
  );
};
