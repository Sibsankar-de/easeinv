"use client";

import { useState } from "react";
import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Modal, ModalHeader } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { GalleryModal } from "@/components/modules/image-gallery/GalleryModal";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { AppDispatch } from "@/store/store";
import {
  createCollectionThunk,
  selectCollectionState,
  updateCollectionThunk,
} from "@/store/features/collectionSlice";
import { CollectionDto } from "@/types/dto/collectionDto";
import { GalleryImageDto } from "@/types/dto/galleryImageDto";
import { toast } from "@/utils/toast";

interface SelectedThumbnailState {
  imageId: string;
  url: string;
  name: string;
}

export interface CollectionCreateEditModalProps {
  openState: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  collection?: CollectionDto | null;
  mode?: "create" | "edit";
}

export function CollectionCreateEditModal({
  openState,
  onClose,
  onSuccess,
  collection,
  mode = "create",
}: CollectionCreateEditModalProps) {
  const formKey = `${mode}-${collection?.id ?? "new"}`;

  return (
    <Modal
      openState={openState}
      onClose={onClose}
      className="w-[90vw] space-y-5 p-4 sm:w-xl"
      header={
        <ModalHeader
          title={mode === "edit" ? "Edit Collection" : "Create Collection"}
        />
      }
    >
      {openState && (
        <CollectionFormFields
          key={formKey}
          mode={mode}
          collection={collection}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

function CollectionFormFields({
  mode,
  collection,
  onClose,
  onSuccess,
}: Omit<CollectionCreateEditModalProps, "openState"> & {
  mode: "create" | "edit";
}) {
  const { storeId } = useStoreNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const { createStatus, updateStatus } = useSelector(selectCollectionState);

  const initialThumbnail: SelectedThumbnailState | null =
    mode === "edit" && collection?.thumbnailImageId && collection?.thumbnailUrl
      ? {
          imageId: collection.thumbnailImageId,
          url: collection.thumbnailUrl,
          name: collection.thumbnailName || collection.name,
        }
      : null;

  const [name, setName] = useState(
    mode === "edit" && collection ? collection.name || "" : "",
  );
  const [description, setDescription] = useState(
    mode === "edit" && collection ? collection.description || "" : "",
  );
  const [selectedThumbnail, setSelectedThumbnail] =
    useState<SelectedThumbnailState | null>(initialThumbnail);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  const isLoading = createStatus === "loading" || updateStatus === "loading";

  const handleThumbnailSelect = (images: GalleryImageDto[]) => {
    const image = images[0];
    if (!image) return;
    setSelectedThumbnail({
      imageId: image.id,
      url: image.url,
      name: image.name,
    });
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.warn("Collection name is required.");
      return;
    }

    const trimmedDescription = description.trim() || null;
    const thumbnailImageId = selectedThumbnail?.imageId ?? null;

    if (mode === "create") {
      dispatch(
        createCollectionThunk({
          storeId,
          name: trimmedName,
          description: trimmedDescription,
          thumbnailImageId,
        }),
      )
        .unwrap()
        .then(() => {
          toast.success("Collection created successfully!");
          onSuccess?.();
          onClose();
        });
      return;
    }

    if (collection) {
      dispatch(
        updateCollectionThunk({
          storeId,
          id: collection.id,
          name: trimmedName,
          description: trimmedDescription,
          thumbnailImageId,
        }),
      )
        .unwrap()
        .then(() => {
          toast.success("Collection updated successfully!");
          onSuccess?.();
          onClose();
        });
    }
  };

  return (
    <>
      <div className="space-y-4">
        <div>
          <Label htmlFor="collection-name" required>
            Collection Name
          </Label>
          <Input
            id="collection-name"
            placeholder="e.g. Summer Essentials"
            value={name}
            onValueChange={setName}
            disabled={isLoading}
          />
        </div>

        <div>
          <Label htmlFor="collection-description">Description</Label>
          <Textarea
            id="collection-description"
            placeholder="Optional short description for your storefront"
            value={description}
            onValueChange={setDescription}
            maxLength={500}
            rows={3}
            disabled={isLoading}
          />
        </div>

        <div>
          <Label>Collection Thumbnail</Label>
          {selectedThumbnail ? (
            <div className="flex items-center gap-4 rounded-lg border border-border bg-muted/30 p-3">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                <Image
                  src={selectedThumbnail.url}
                  alt={selectedThumbnail.name}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {selectedThumbnail.name}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsGalleryOpen(true)}
                    disabled={isLoading}
                  >
                    Change
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setSelectedThumbnail(null)}
                    disabled={isLoading}
                  >
                    <X className="size-3.5" />
                    Remove
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <Button
              variant="none"
              onClick={() => setIsGalleryOpen(true)}
              disabled={isLoading}
              className="flex h-28 w-full flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground"
            >
              <ImagePlus className="size-6" />
              <span className="text-xs font-medium">
                Select thumbnail from gallery
              </span>
            </Button>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-3">
        <Button variant="outline" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={handleSave}
          disabled={isLoading || !name.trim()}
          loading={isLoading}
        >
          {mode === "edit" ? "Save Changes" : "Create Collection"}
        </Button>
      </div>

      <GalleryModal
        open={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
        onSelect={handleThumbnailSelect}
        multiSelect={false}
        selectedImages={selectedThumbnail ? [selectedThumbnail] : []}
      />
    </>
  );
}
