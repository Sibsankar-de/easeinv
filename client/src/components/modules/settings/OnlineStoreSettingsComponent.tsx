"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { CloudCheck, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField, FormSection, FormSwitch } from "@/components/ui/form-layout";
import { Input } from "@/components/ui/input";
import { KeywordInput } from "@/components/ui/keyword-input";
import { LogoUploader } from "@/components/ui/logo-uploader";
import { FormSkeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { NavActionButton } from "@/components/modules/navbar/Navbar";
import { useNavContext } from "@/contexts/NavContext";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  selectCurrentStoreState,
  updateStoreSettingsThunk,
  uploadFaviconThunk,
} from "@/store/features/currentStoreSlice";
import {
  OnlineStoreContactDto,
  OnlineStoreSeoDto,
} from "@/types/dto/storeDto";
import { toast } from "@/utils/toast";

const EMPTY_CONTACT: OnlineStoreContactDto = {
  email: "",
  phone: "",
  address: "",
  supportHours: "",
};

const EMPTY_SEO: OnlineStoreSeoDto = {
  title: "",
  description: "",
  keywords: [],
};

export const OnlineStoreSettingsComponent = () => {
  const { storeId } = useStoreNavigation();
  const { setActionButtons } = useNavContext();
  const dispatch = useDispatch();

  const {
    data: { currentStore, storeSettings },
    status,
    settingsUpdateStatus,
    faviconUploadStatus,
  } = useSelector(selectCurrentStoreState);

  const [contactDraft, setContactDraft] = useState<
    Partial<OnlineStoreContactDto>
  >({});
  const [seoDraft, setSeoDraft] = useState<Partial<OnlineStoreSeoDto>>({});
  const [autoAnswerDraft, setAutoAnswerDraft] = useState<boolean | null>(null);

  const contact = useMemo<OnlineStoreContactDto>(
    () => ({
      ...EMPTY_CONTACT,
      ...storeSettings?.onlineStoreContact,
      ...contactDraft,
    }),
    [storeSettings?.onlineStoreContact, contactDraft],
  );
  const seo = useMemo<OnlineStoreSeoDto>(
    () => ({ ...EMPTY_SEO, ...storeSettings?.onlineStoreSeo, ...seoDraft }),
    [storeSettings?.onlineStoreSeo, seoDraft],
  );
  const autoAnswerQuestions =
    autoAnswerDraft ?? Boolean(storeSettings?.autoAnswerQuestions);

  const isUpdating = settingsUpdateStatus === "loading";

  const updateContact = (changes: Partial<OnlineStoreContactDto>) =>
    setContactDraft((prev) => ({ ...prev, ...changes }));
  const updateSeo = (changes: Partial<OnlineStoreSeoDto>) =>
    setSeoDraft((prev) => ({ ...prev, ...changes }));

  const handleSaveChanges = useCallback(() => {
    if (isUpdating || !storeId) return;
    dispatch(
      updateStoreSettingsThunk({
        storeId,
        updateData: {
          onlineStoreContact: contact,
          onlineStoreSeo: seo,
          autoAnswerQuestions,
        },
      }),
    )
      .unwrap()
      .then(() => {
        setContactDraft({});
        setSeoDraft({});
        setAutoAnswerDraft(null);
        toast.success("Online store settings saved!");
      });
  }, [dispatch, storeId, isUpdating, contact, seo, autoAnswerQuestions]);

  const handleFaviconUpload = (file: File | undefined) => {
    if (!file || !storeId) return;
    const formData = new FormData();
    formData.append("favicon", file);
    dispatch(uploadFaviconThunk({ storeId, formData }))
      .unwrap()
      .then(() => {
        toast.success("Favicon uploaded!");
      });
  };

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
    return <FormSkeleton rows={6} />;
  }

  return (
    <div className="space-y-6">
      <FormSection
        title="Branding"
        description={
          <>
            To show new branding, contact, or SEO details in your store, save
            them and ask for the update in the{" "}
            <Link
              href={`/stores/${storeId}/online-store/editor`}
              className="font-medium text-primary hover:underline"
            >
              store editor
            </Link>
            .
          </>
        }
      >
        <FormField label="Favicon" htmlFor="favicon">
          <LogoUploader
            id="favicon"
            buttonText="Upload favicon"
            hint="Square PNG or ICO, at least 48x48px"
            accept=".png,.ico"
            fallbackIcon={Globe}
            imagePreviewUrl={storeSettings?.onlineStoreFaviconUrl}
            isUploading={faviconUploadStatus === "loading"}
            onFileSelect={handleFaviconUpload}
          />
        </FormField>
      </FormSection>

      <FormSection
        title="Contact details"
        description="Shown to your store's visitors. Empty email, phone, and address fields use your general store information."
        contentClassName="grid grid-cols-1 gap-4 space-y-0 md:grid-cols-2"
      >
        <FormField label="Email" htmlFor="contact-email">
          <Input
            id="contact-email"
            type="email"
            value={contact.email}
            placeholder={currentStore?.contactEmail || "support@business.com"}
            onValueChange={(email) => updateContact({ email })}
            disabled={isUpdating}
          />
        </FormField>
        <FormField label="Phone" htmlFor="contact-phone">
          <Input
            id="contact-phone"
            type="tel"
            maxLength={40}
            value={contact.phone}
            placeholder={currentStore?.contactNo || "+91 (555) 000-0000"}
            onValueChange={(phone) => updateContact({ phone })}
            disabled={isUpdating}
          />
        </FormField>
        <FormField label="Address" htmlFor="contact-address">
          <Input
            id="contact-address"
            maxLength={300}
            value={contact.address}
            placeholder={currentStore?.addressLine || "Street, city, country"}
            onValueChange={(address) => updateContact({ address })}
            disabled={isUpdating}
          />
        </FormField>
        <FormField label="Support hours" htmlFor="contact-support-hours">
          <Input
            id="contact-support-hours"
            maxLength={120}
            value={contact.supportHours}
            placeholder="Mon to Fri, 9 AM to 6 PM"
            onValueChange={(supportHours) => updateContact({ supportHours })}
            disabled={isUpdating}
          />
        </FormField>
      </FormSection>

      <FormSection
        title="Search engine listing"
        description="How your store's home page appears in search results"
      >
        <FormField
          label="Page title"
          htmlFor="store-seo-title"
          hint={`${seo.title.length}/70 characters recommended`}
        >
          <Input
            id="store-seo-title"
            maxLength={160}
            value={seo.title}
            placeholder={currentStore?.name}
            onValueChange={(title) => updateSeo({ title })}
            disabled={isUpdating}
          />
        </FormField>
        <FormField
          label="Meta description"
          htmlFor="store-seo-description"
          hint={`${seo.description.length}/160 characters recommended`}
        >
          <Textarea
            id="store-seo-description"
            rows={3}
            maxLength={320}
            value={seo.description}
            placeholder="Describe what your store sells"
            onValueChange={(description) => updateSeo({ description })}
            disabled={isUpdating}
          />
        </FormField>
        <FormField label="Keywords" htmlFor="store-seo-keywords">
          <KeywordInput
            id="store-seo-keywords"
            value={seo.keywords}
            onChange={(keywords) => updateSeo({ keywords })}
            disabled={isUpdating}
          />
        </FormField>
      </FormSection>

      <FormSection title="Store editor">
        <FormSwitch
          id="auto-answer-questions"
          title="Answer questions automatically"
          description="Use the recommended answers when the editor has questions about your request"
          checked={autoAnswerQuestions}
          onCheckedChange={setAutoAnswerDraft}
          disabled={isUpdating}
        />
      </FormSection>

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
