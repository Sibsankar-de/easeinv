"use client";

import { PrimaryBox } from "@/components/ui/primary-box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoUploader } from "@/components/ui/logo-uploader";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  selectCurrentStoreState,
  updateStoreSettingsThunk,
  uploadQRCodeThunk,
  uploadStoreLogoThunk,
} from "@/store/features/currentStoreSlice";
import {
  Building2,
  CloudCheck,
  Landmark,
  Palette,
  ScanQrCode,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "@/utils/toast";
import { FormSkeleton } from "@/components/ui/skeleton";
import { useNavContext } from "@/contexts/NavContext";
import { NavActionButton } from "@/components/modules/navbar/Navbar";
import { LineToggle } from "@/components/ui/line-toggle";
import { Select } from "@/components/ui/select";
import { PAYMENT_METHOD_OPTIONS } from "@/constants/paymentMethods";
import { InvoicePaymentMethod } from "@/types/dto/invoiceDto";

export const InvoiceSettingsComponent = () => {
  const { storeId } = useStoreNavigation();
  const { setActionButtons } = useNavContext();

  const dispatch = useDispatch();
  const {
    data: { storeSettings },
    status,
    settingsUpdateStatus,
    logoUploadStatus,
    qrUploadStatus,
  } = useSelector(selectCurrentStoreState);

  const [formData, setFormData] = useState({
    invoiceNumberPrefix: "",
    roundupInvoiceTotal: false,
    enableFastBilling: false,
    defaultPaymentMethod: InvoicePaymentMethod.CASH,
    invoiceStoreName: "",
    invoiceStoreAddress: "",
    invoiceFooterNote: "",
    invoiceStoreLogoUrl: "",
    invoicePaymentQrCode: "",
    invoiceBankDetails: {
      accountName: "",
      accountNumber: "",
      bankName: "",
      bankCode: "",
    },
  });

  const invoiceBankDetails = formData.invoiceBankDetails;

  function handleFormDataChange(key: keyof typeof formData, value: any) {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function handleBankDetailsChange(
    key: keyof typeof formData.invoiceBankDetails,
    value: string,
  ) {
    setFormData((prev) => ({
      ...prev,
      invoiceBankDetails: {
        ...prev.invoiceBankDetails,
        [key]: value,
      },
    }));
  }

  useEffect(() => {
    if (!storeSettings) return;
    const data: Record<string, unknown> = {};
    Object.keys(formData).forEach((key) => {
      const storeKey = key as keyof typeof storeSettings;
      const val = storeSettings[storeKey];
      if (val !== undefined && val !== null) {
        data[key] = val;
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

  const handleLogoUpload = (file: File | undefined) => {
    if (!file || !storeId) {
      return;
    }
    const formData = new FormData();
    formData.append("storeLogo", file);
    dispatch(uploadStoreLogoThunk({ storeId, formData }))
      .unwrap()
      .then(() => {
        toast.success("Store logo uploaded!");
      });
  };

  const handleQrUpload = (file: File | undefined) => {
    if (!file || !storeId) {
      return;
    }
    const formData = new FormData();
    formData.append("qrCode", file);
    dispatch(uploadQRCodeThunk({ storeId, formData }))
      .unwrap()
      .then(() => {
        toast.success("QR code uploaded!");
      });
  };

  const isUpdating = settingsUpdateStatus === "loading";
  const isLogoUploading = logoUploadStatus === "loading";
  const isQrUploading = qrUploadStatus === "loading";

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
    return <FormSkeleton rows={6} />;
  }

  return (
    <div className="space-y-6">
      <PrimaryBox className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="invoicePrefix">Invoice Number Prefix</Label>
          <Input
            id="invoicePrefix"
            value={formData.invoiceNumberPrefix}
            placeholder="INV"
            disabled={isUpdating}
            onValueChange={(e) => handleFormDataChange("invoiceNumberPrefix", e)}
          />
          <p className="text-xs text-muted-foreground">Example: INV-1001, INV-1002</p>
        </div>
        <div>
          <LineToggle
            id="roundup-total"
            title="Roundup Total"
            subTitle="eg: 4.5 = 5"
            toggleProps={{
              isActive: formData.roundupInvoiceTotal,
              disabled: isUpdating,
              onChange: (e) => handleFormDataChange("roundupInvoiceTotal", e),
            }}
          />
        </div>

        <div className="space-y-4">
          <LineToggle
            id="fast-billing"
            title="Fast Billing"
            subTitle="Skip payment method selection and open the invoice modal directly with a default payment method"
            toggleProps={{
              isActive: formData.enableFastBilling,
              disabled: isUpdating,
              onChange: (e) => handleFormDataChange("enableFastBilling", e),
            }}
          />

          {formData.enableFastBilling && (
            <div className="space-y-2 pt-1">
              <Label htmlFor="defaultPaymentMethod">
                Default Payment Method
              </Label>
              <Select
                id="defaultPaymentMethod"
                options={PAYMENT_METHOD_OPTIONS.map((m) => ({
                  key: m.value,
                  value: m.label,
                }))}
                value={formData.defaultPaymentMethod}
                disabled={isUpdating}
                onChange={(val) =>
                  handleFormDataChange(
                    "defaultPaymentMethod",
                    val as InvoicePaymentMethod,
                  )
                }
              />
            </div>
          )}
        </div>
      </PrimaryBox>

      <PrimaryBox className="space-y-6">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
            <Palette className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-foreground">Branding</h2>
            <p className="text-sm text-muted-foreground">Configure invoice branding</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="invoiceStoreName">Store name in Invoice</Label>
          <Input
            id="invoiceStoreName"
            placeholder="Write the name"
            value={formData.invoiceStoreName}
            onValueChange={(e) => handleFormDataChange("invoiceStoreName", e)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invoiceFooter">Invoice Footer note</Label>
          <Input
            id="invoiceFooter"
            placeholder="Write the footer line. eg, Thank you!"
            value={formData.invoiceFooterNote}
            onValueChange={(e) => handleFormDataChange("invoiceFooterNote", e)}
          />
        </div>

        <div className="space-y-4">
          <Label>Store Logo</Label>
          <LogoUploader
            id="store-logo"
            buttonText="Upload Logo"
            fallbackIcon={Building2}
            imagePreviewUrl={formData.invoiceStoreLogoUrl}
            isUploading={isLogoUploading}
            onFileSelect={handleLogoUpload}
          />
        </div>
      </PrimaryBox>

      <PrimaryBox className="space-y-6">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-success/10 rounded-lg flex items-center justify-center">
            <Landmark className="w-5 h-5 text-success" />
          </div>
          <div>
            <h2 className="text-foreground">Banking</h2>
            <p className="text-sm text-muted-foreground">Configure invoice banking</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="invoiceBankDetals">Bank account details</Label>
          <Input
            id="invoiceBankDetals"
            placeholder="Account Name"
            value={invoiceBankDetails.accountName}
            onValueChange={(e) => handleBankDetailsChange("accountName", e)}
          />
          <Input
            id="accountNumber"
            placeholder="Account number"
            value={invoiceBankDetails.accountNumber}
            onValueChange={(e) => handleBankDetailsChange("accountNumber", e)}
          />
          <Input
            id="bankName"
            placeholder="Bank Name"
            value={invoiceBankDetails.bankName}
            onValueChange={(e) => handleBankDetailsChange("bankName", e)}
          />
          <Input
            id="bankCode"
            placeholder="Bank Code / IFSC code"
            value={invoiceBankDetails.bankCode}
            onValueChange={(e) => handleBankDetailsChange("bankCode", e)}
          />
        </div>

        <div className="space-y-4">
          <Label>Payment QR code</Label>
          <LogoUploader
            id="qr-code"
            buttonText="Upload QR code"
            fallbackIcon={ScanQrCode}
            imagePreviewUrl={formData.invoicePaymentQrCode}
            isUploading={isQrUploading}
            onFileSelect={handleQrUpload}
          />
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
