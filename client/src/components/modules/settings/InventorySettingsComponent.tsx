"use client";

import { PrimaryBox } from "@/components/ui/primary-box";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  selectCurrentStoreState,
  updateStoreSettingsThunk,
} from "@/store/features/currentStoreSlice";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "@/utils/toast";
import { ProductUnitAddSection } from "./ProductUnitAddSection";
import { FormSkeleton } from "@/components/ui/skeleton";
import { useNavContext } from "@/contexts/NavContext";
import { NavActionButton } from "@/components/modules/navbar/Navbar";
import { LineToggle } from "@/components/ui/line-toggle";
import { CloudCheck } from "lucide-react";

export const InventorySettingsComponent = () => {
  const { storeId } = useStoreNavigation();
  const { setActionButtons } = useNavContext();

  const dispatch = useDispatch();
  const {
    data: { storeSettings },
    status,
    settingsUpdateStatus,
  } = useSelector(selectCurrentStoreState);

  const [formData, setFormData] = useState({
    enableInventoryTracking: false,
    customUnits: [],
  });

  function handleFormDataChange(key: keyof typeof formData, value: any) {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  useEffect(() => {
    if (!storeSettings) return;
    let data: any = {};
    Object.keys(formData).map((key) => {
      const storeKey = key as keyof typeof storeSettings;
      if (storeSettings[storeKey]) {
        data[key] = storeSettings[storeKey];
      }
    });

    setFormData((prev) => ({
      ...prev,
      ...data,
    }));
  }, [storeSettings]);

  const handleSaveChanges = () => {
    if (settingsUpdateStatus !== "loading" && storeId) {
      dispatch(updateStoreSettingsThunk({ storeId, updateData: formData }))
        .unwrap()
        .then(() => {
          toast.success("Store settings saved!");
        });
    }
  };

  const isUpdating = settingsUpdateStatus === "loading";

  useEffect(() => {
    setActionButtons(
      <NavActionButton
        onClick={handleSaveChanges}
        disabled={isUpdating}
        loading={isUpdating}
      >
        <CloudCheck size={17} />
        Save Changes
      </NavActionButton>,
    );
  }, [setActionButtons, isUpdating, formData]);

  if (status === "loading") {
    return <FormSkeleton rows={3} />;
  }

  return (
    <div className="space-y-6">
      <PrimaryBox>
        <div className="space-y-6">
          <div>
            <LineToggle
              id="stock-tracking"
              title="Enable Stock tracking"
              subTitle="It will track your stock."
              toggleProps={{
                isActive: formData.enableInventoryTracking,
                disabled: isUpdating,
                onChange: (e) =>
                  handleFormDataChange("enableInventoryTracking", e),
              }}
            />
          </div>
          <div>
            <Label>Add custom Units</Label>
            <ProductUnitAddSection
              onChange={(e) => handleFormDataChange("customUnits", e)}
            />
          </div>
        </div>
      </PrimaryBox>

      <div className="flex justify-end">
        <Button
          variant="dark"
          onClick={handleSaveChanges}
          disabled={isUpdating}
          loading={isUpdating}
        >
          <CloudCheck size={17} />
          Save Changes
        </Button>
      </div>
    </div>
  );
};
