"use client";

import React from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { ArrowLeft, Mail } from "lucide-react";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";

interface CustomerAuthOtpFormProps {
  email: string;
  otp: string;
  error: string;
  isSubmitting: boolean;
  resendTimer: number;
  onOtpChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onChangeEmail: () => void;
  onResend: () => void;
}

export const CustomerAuthOtpForm = ({
  email,
  otp,
  error,
  isSubmitting,
  resendTimer,
  onOtpChange,
  onSubmit,
  onChangeEmail,
  onResend,
}: CustomerAuthOtpFormProps) => {
  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center">
          <Mail className="w-5 h-5 text-primary" />
        </div>
        <h1 className="text-xl font-semibold text-foreground">
          Check your email
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter the 6-digit code sent to{" "}
          <span className="font-medium text-foreground">{email}</span>
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="flex justify-center">
          <InputOTP
            maxLength={6}
            pattern={REGEXP_ONLY_DIGITS}
            value={otp}
            disabled={isSubmitting}
            autoFocus
            autoComplete="one-time-code"
            onChange={onOtpChange}
          >
            <InputOTPGroup>
              {Array.from({ length: 6 }, (_, index) => (
                <InputOTPSlot
                  key={index}
                  index={index}
                  className="h-12 w-11 text-lg font-semibold sm:w-12"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>

        {error && <Banner variant="danger" size="sm" description={error} />}

        <Button
          type="submit"
          variant="primary"
          className="w-full justify-center"
          disabled={isSubmitting || otp.length !== 6}
          loading={isSubmitting}
        >
          Verify &amp; continue
        </Button>
      </form>

      <div className="flex items-center justify-between pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onChangeEmail}
          disabled={isSubmitting}
        >
          <ArrowLeft className="size-3.5" />
          Change email
        </Button>

        <Button
          type="button"
          variant="link"
          size="sm"
          disabled={resendTimer > 0 || isSubmitting}
          onClick={onResend}
        >
          {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend code"}
        </Button>
      </div>
    </div>
  );
};
