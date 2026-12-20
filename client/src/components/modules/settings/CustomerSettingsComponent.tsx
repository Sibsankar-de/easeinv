"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { CloudCheck } from "lucide-react";
import { PrimaryBox } from "@/components/ui/primary-box";
import { Button } from "@/components/ui/button";
import { FormSkeleton } from "@/components/ui/skeleton";
import { LineToggle } from "@/components/ui/line-toggle";
import { NavActionButton } from "@/components/modules/navbar/Navbar";
import { useNavContext } from "@/contexts/NavContext";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  selectCurrentStoreState,
  updateStoreSettingsThunk,
} from "@/store/features/currentStoreSlice";
import { toast } from "@/utils/toast";
import descriptiveTooltip from "@/constants/descriptiveTooltip";

export const CustomerSettingsComponent = () => {
  const { storeId } = useStoreNavigation();
  const { setActionButtons } = useNavContext();
  const dispatch = useDispatch();

  const {
    data: { storeSettings },
    status,
    settingsUpdateStatus,
  } = useSelector(selectCurrentStoreState);

  const [draftEnabled, setDraftEnabled] = useState<boolean | null>(null);

  const enableExternalCustomerAuth =
    draftEnabled ?? Boolean(storeSettings?.enableExternalCustomerAuth);

  const isUpdating = settingsUpdateStatus === "loading";

  const handleSaveChanges = useCallback(() => {
    if (settingsUpdateStatus !== "loading" && storeId) {
      dispatch(
        updateStoreSettingsThunk({
          storeId,
          updateData: { enableExternalCustomerAuth },
        }),
      )
        .unwrap()
        .then(() => {
          setDraftEnabled(null);
          toast.success("Customer settings saved!");
        });
    }
  }, [dispatch, enableExternalCustomerAuth, settingsUpdateStatus, storeId]);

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
  }, [setActionButtons, isUpdating, handleSaveChanges]);

  if (status === "loading") {
    return <FormSkeleton rows={2} />;
  }

  return (
    <div className="space-y-6">
      <PrimaryBox>
        <LineToggle
          id="enable-external-customer-auth"
          title="Enable external customer registration & authentication"
          subTitle={
            <>
              Allow customers to sign up and log in via email OTP from your
              external storefront or app.{" "}
              <Link
                href="/docs/customer-auth"
                className="text-primary hover:underline font-medium"
              >
                Learn more
              </Link>
            </>
          }
          info={descriptiveTooltip.EXTERNAL_CUSTOMER_AUTH}
          toggleProps={{
            isActive: enableExternalCustomerAuth,
            disabled: isUpdating,
            onChange: (value) => setDraftEnabled(value),
          }}
        />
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
