"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { PrimaryBox } from "@/components/ui/primary-box";
import { Loader } from "@/components/ui/loader";
import { AppLogoFull } from "@/components/ui/app-logo";
import api from "@/configs/axios-config";
import { requestHandler } from "@/utils/api-request";
import {
  CustomerAuthCredentialsForm,
  type CustomerAuthMode,
} from "./CustomerAuthCredentialsForm";
import { CustomerAuthOtpForm } from "./CustomerAuthOtpForm";

type AuthStage = "checking" | "error" | "credentials" | "otp" | "redirecting";

interface CustomerAuthComponentProps {
  ticket?: string;
  initialMode?: CustomerAuthMode;
}

interface AuthContextData {
  storeId: string;
  storeName: string;
  logoUrl: string;
  redirectUrl: string;
  ticket: string;
}

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
};

export const CustomerAuthComponent = ({
  ticket: initialTicket,
  initialMode = "login",
}: CustomerAuthComponentProps) => {
  const [stage, setStage] = useState<AuthStage>("checking");
  const [mode, setMode] = useState<CustomerAuthMode>(initialMode);
  const [context, setContext] = useState<AuthContextData | null>(null);
  const [accessError, setAccessError] = useState("");

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [otp, setOtp] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const verifyAccess = async () => {
      if (!initialTicket) {
        setAccessError(
          "This sign-in link is missing a valid authentication ticket.",
        );
        setStage("error");
        return;
      }

      await requestHandler(async () => {
        await api
          .get("/customers/authenticate/context", {
            params: { ticket: initialTicket },
            withCredentials: false,
          })
          .then((res) => {
            if (cancelled) return;
            setContext(res.data.data);
            setStage("credentials");
          })
          .catch((err) => {
            if (cancelled) return;
            setAccessError(
              getErrorMessage(
                err,
                "Unable to verify access for this authentication page.",
              ),
            );
            setStage("error");
          });
      })();
    };

    verifyAccess();
    return () => {
      cancelled = true;
    };
  }, [initialTicket]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const sendOtpRequest = async (targetMode: CustomerAuthMode) => {
    if (!context) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError("Please enter your email address.");
      return;
    }

    if (targetMode === "signup" && !fullName.trim()) {
      setFormError("Please enter your full name.");
      return;
    }

    setFormError("");
    setIsSubmitting(true);

    try {
      await requestHandler(async () => {
        await api
          .post(
            `/customers/authenticate?mode=${targetMode}`,
            {
              email: trimmedEmail,
              ...(targetMode === "signup" ? { fullName: fullName.trim() } : {}),
              ticket: context.ticket,
            },
            { withCredentials: false },
          )
          .then((res) => {
            const data = res.data.data;
            setChallengeId(data.challengeId);
            setOtp("");
            setResendTimer(data.resendCooldown ?? 30);
            setStage("otp");
          })
          .catch((err) => {
            setFormError(
              getErrorMessage(
                err,
                "Could not send verification code. Please try again.",
              ),
            );
          });
      })();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendOtpRequest(mode);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!context) return;

    if (otp.length !== 6) {
      setFormError("Please enter the complete 6-digit code.");
      return;
    }

    setFormError("");
    setIsSubmitting(true);

    try {
      await requestHandler(async () => {
        await api
          .post(
            "/customers/authenticate/verify-otp",
            {
              challengeId,
              otp,
              ticket: context.ticket,
            },
            { withCredentials: false },
          )
          .then((res) => {
            const { redirectUrl: targetUrl } = res.data.data;
            setStage("redirecting");
            window.location.href = targetUrl;
          })
          .catch((err) => {
            setFormError(
              getErrorMessage(
                err,
                "Invalid verification code. Please try again.",
              ),
            );
          });
      })();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="flex flex-col items-center mb-6">
        {context?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={context.logoUrl}
            alt={context.storeName}
            className="h-12 w-auto object-contain mb-3"
          />
        ) : (
          <div className="mb-3">
            <AppLogoFull size={130} />
          </div>
        )}
        {context?.storeName && (
          <p className="text-sm font-medium text-muted-foreground">
            {context.storeName}
          </p>
        )}
      </div>

      <PrimaryBox className="p-6 sm:p-8 shadow-sm">
        {stage === "checking" && (
          <div className="flex flex-col items-center text-center py-8">
            <Loader
              className="border-primary/15 border-t-primary mb-4"
              size={40}
              stroke={3}
            />
            <p className="text-sm text-muted-foreground">
              Verifying store access...
            </p>
          </div>
        )}

        {stage === "error" && (
          <div className="flex flex-col items-center text-center py-6">
            <div className="bg-destructive/10 p-3 rounded-full mb-4">
              <ShieldAlert className="w-8 h-8 text-destructive" />
            </div>
            <h1 className="text-xl font-semibold text-foreground mb-2">
              Unable to continue
            </h1>
            <p className="text-sm text-muted-foreground">{accessError}</p>
          </div>
        )}

        {stage === "credentials" && (
          <CustomerAuthCredentialsForm
            mode={mode}
            email={email}
            fullName={fullName}
            error={formError}
            isSubmitting={isSubmitting}
            onModeChange={(nextMode) => {
              setMode(nextMode);
              setFormError("");
            }}
            onEmailChange={(value) => {
              setEmail(value);
              setFormError("");
            }}
            onFullNameChange={(value) => {
              setFullName(value);
              setFormError("");
            }}
            onSubmit={handleCredentialsSubmit}
          />
        )}

        {stage === "otp" && (
          <CustomerAuthOtpForm
            email={email}
            otp={otp}
            error={formError}
            isSubmitting={isSubmitting}
            resendTimer={resendTimer}
            onOtpChange={(value) => {
              setOtp(value);
              setFormError("");
            }}
            onSubmit={handleVerifyOtp}
            onChangeEmail={() => {
              setStage("credentials");
              setFormError("");
            }}
            onResend={() => sendOtpRequest("login")}
          />
        )}

        {stage === "redirecting" && (
          <div className="flex flex-col items-center text-center py-8 space-y-3">
            <div className="bg-success/10 p-3 rounded-full">
              <CheckCircle2 className="w-8 h-8 text-success" />
            </div>
            <h1 className="text-xl font-semibold text-foreground">Verified!</h1>
            <p className="text-sm text-muted-foreground">
              Redirecting you back to {context?.storeName || "the store"}...
            </p>
          </div>
        )}
      </PrimaryBox>

      <p className="text-center text-xs text-muted-foreground mt-6">
        Secured by EaseInv
      </p>
    </div>
  );
};
