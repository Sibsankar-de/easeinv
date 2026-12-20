"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { CheckCircle2, Package, ShieldAlert } from "lucide-react";
import { AppLogoFull } from "@/components/ui/app-logo";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { PrimaryBox } from "@/components/ui/primary-box";
import { StarRating } from "@/components/ui/star-rating";
import { Textarea } from "@/components/ui/textarea";
import api from "@/configs/axios-config";
import {
  ReviewTokenContextDto,
  SubmitReviewItemPayload,
} from "@/types/dto/reviewDto";
import { requestHandler } from "@/utils/api-request";

type ReviewStage = "loading" | "error" | "form" | "submitted";

type DraftReviewState = {
  rating: number;
  title: string;
  comment: string;
};

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
};

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export const PublicReviewForm = ({ token }: { token?: string }) => {
  const [stage, setStage] = useState<ReviewStage>("loading");
  const [context, setContext] = useState<ReviewTokenContextDto | null>(null);
  const [accessError, setAccessError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, DraftReviewState>>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadContext = async () => {
      if (!token) {
        setAccessError("This review link is missing a valid token.");
        setStage("error");
        return;
      }

      await requestHandler(async () => {
        await api
          .get("/reviews/submit/context", {
            params: { token },
            withCredentials: false,
          })
          .then((res) => {
            if (cancelled) return;
            const data: ReviewTokenContextDto = res.data.data;
            const initialDrafts: Record<string, DraftReviewState> = {};
            data.products.forEach((product) => {
              initialDrafts[product.productId] = {
                rating: 0,
                title: "",
                comment: "",
              };
            });
            setContext(data);
            setDrafts(initialDrafts);
            setStage("form");
          })
          .catch((err) => {
            if (cancelled) return;
            setAccessError(
              getErrorMessage(
                err,
                "This review link is invalid or has expired.",
              ),
            );
            setStage("error");
          });
      })();
    };

    loadContext();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const updateDraft = (productId: string, patch: Partial<DraftReviewState>) => {
    setFormError("");
    setDrafts((prev) => ({
      ...prev,
      [productId]: {
        ...prev[productId],
        ...patch,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!context || !token) return;

    const payloadItems: SubmitReviewItemPayload[] = [];

    for (const product of context.products) {
      const draft = drafts[product.productId];
      if (!draft) continue;

      const hasAnyInput =
        draft.rating > 0 ||
        draft.title.trim().length > 0 ||
        draft.comment.trim().length > 0;

      if (!hasAnyInput) continue;

      if (draft.rating < 1 || draft.rating > 5) {
        setFormError(`Please select a star rating for "${product.name}".`);
        return;
      }

      const comment = draft.comment.trim();
      if (comment.length < 3) {
        setFormError(
          `Please write a brief review (at least 3 characters) for "${product.name}".`,
        );
        return;
      }

      payloadItems.push({
        productId: product.productId,
        rating: draft.rating,
        title: draft.title.trim() || undefined,
        comment,
      });
    }

    if (payloadItems.length === 0) {
      setFormError(
        "Please rate and review at least one product before submitting.",
      );
      return;
    }

    setFormError("");
    setIsSubmitting(true);

    try {
      await requestHandler(async () => {
        await api
          .post(
            "/reviews/submit",
            {
              token,
              reviews: payloadItems,
            },
            { withCredentials: false },
          )
          .then(() => {
            setStage("submitted");
          })
          .catch((err) => {
            setFormError(
              getErrorMessage(
                err,
                "Unable to submit your review. Please try again.",
              ),
            );
          });
      })();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col items-center mb-6 text-center">
        <div className="mb-3">
          <AppLogoFull size={130} />
        </div>
        {context?.storeName && (
          <p className="text-sm font-medium text-muted-foreground">
            {context.storeName}
          </p>
        )}
      </div>

      {stage === "loading" && (
        <PrimaryBox className="p-8 text-center">
          <div className="flex flex-col items-center py-6">
            <Loader
              className="border-primary/15 border-t-primary mb-4"
              size={40}
              stroke={3}
            />
            <p className="text-sm text-muted-foreground">
              Verifying your review link...
            </p>
          </div>
        </PrimaryBox>
      )}

      {stage === "error" && (
        <PrimaryBox className="p-8 text-center">
          <div className="flex flex-col items-center py-4">
            <div className="bg-destructive/10 p-3 rounded-full mb-4">
              <ShieldAlert className="size-8 text-destructive" />
            </div>
            <h1 className="text-xl font-semibold text-foreground mb-2">
              Unable to open review form
            </h1>
            <p className="text-sm text-muted-foreground max-w-md">
              {accessError}
            </p>
          </div>
        </PrimaryBox>
      )}

      {stage === "submitted" && (
        <PrimaryBox className="p-8 text-center">
          <div className="flex flex-col items-center py-4 space-y-3">
            <div className="bg-success/10 p-3 rounded-full">
              <CheckCircle2 className="size-8 text-success" />
            </div>
            <h1 className="text-2xl font-semibold text-foreground">
              Thank you for your review!
            </h1>
            <p className="text-sm text-muted-foreground max-w-md">
              Your feedback for order #{context?.orderNumber} at{" "}
              {context?.storeName} has been recorded. This review link has now
              expired.
            </p>
          </div>
        </PrimaryBox>
      )}

      {stage === "form" && context && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <PrimaryBox className="p-6">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Rate &amp; Review Your Order
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Hi{" "}
              <span className="font-medium text-foreground">
                {context.customerName}
              </span>
              , share your experience with the products from order{" "}
              <span className="font-medium text-foreground font-mono">
                #{context.orderNumber}
              </span>
              . Submitting this form will complete and expire this review link.
            </p>
          </PrimaryBox>

          {formError && <Banner variant="danger" description={formError} />}

          <div className="space-y-4">
            {context.products.map((product) => {
              const draft = drafts[product.productId] ?? {
                rating: 0,
                title: "",
                comment: "",
              };

              return (
                <Card key={product.productId}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="size-14 rounded-lg border border-border object-cover shrink-0"
                        />
                      ) : (
                        <div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Package className="size-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold text-foreground truncate">
                          {product.name}
                        </h2>
                        <p className="text-xs text-muted-foreground font-mono">
                          SKU: {product.sku}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Your rating</Label>
                      <div className="flex items-center gap-3">
                        <StarRating
                          value={draft.rating}
                          size="lg"
                          ariaLabelPrefix={`Rate ${product.name}`}
                          onChange={(rating) =>
                            updateDraft(product.productId, { rating })
                          }
                        />
                        {draft.rating > 0 && (
                          <span className="text-sm font-medium text-muted-foreground">
                            {RATING_LABELS[draft.rating]}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`title-${product.productId}`}>
                        Headline (optional)
                      </Label>
                      <Input
                        id={`title-${product.productId}`}
                        placeholder="Summarize your experience"
                        maxLength={120}
                        value={draft.title}
                        onValueChange={(value) =>
                          updateDraft(product.productId, { title: value })
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`comment-${product.productId}`}>
                        Your review
                      </Label>
                      <Textarea
                        id={`comment-${product.productId}`}
                        placeholder="What did you like or dislike about this product?"
                        rows={3}
                        maxLength={2000}
                        value={draft.comment}
                        onValueChange={(value) =>
                          updateDraft(product.productId, { comment: value })
                        }
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <p className="text-xs text-muted-foreground">
              You can review one or all products from your order.
            </p>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
              loadingMessage="Submitting..."
            >
              Submit Review
            </Button>
          </div>
        </form>
      )}

      <p className="text-center text-xs text-muted-foreground mt-8">
        Powered by EaseInv
      </p>
    </div>
  );
};
