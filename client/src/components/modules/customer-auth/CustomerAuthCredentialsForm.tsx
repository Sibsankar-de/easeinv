"use client";

import React from "react";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type CustomerAuthMode = "login" | "signup";

interface CustomerAuthCredentialsFormProps {
  mode: CustomerAuthMode;
  email: string;
  fullName: string;
  error: string;
  isSubmitting: boolean;
  onModeChange: (mode: CustomerAuthMode) => void;
  onEmailChange: (value: string) => void;
  onFullNameChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CustomerAuthCredentialsForm = ({
  mode,
  email,
  fullName,
  error,
  isSubmitting,
  onModeChange,
  onEmailChange,
  onFullNameChange,
  onSubmit,
}: CustomerAuthCredentialsFormProps) => {
  return (
    <div className="space-y-6">
      <div className="text-center space-y-1">
        <h1 className="text-xl font-semibold text-foreground">
          {mode === "login" ? "Sign in" : "Create your account"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {mode === "login"
            ? "We'll email you a one-time code to sign in."
            : "Enter your details to register with a one-time email code."}
        </p>
      </div>

      <Tabs
        value={mode}
        onValueChange={(value) => onModeChange(value as CustomerAuthMode)}
      >
        <TabsList className="grid w-full grid-cols-2 h-10">
          <TabsTrigger value="login">Sign in</TabsTrigger>
          <TabsTrigger value="signup">Sign up</TabsTrigger>
        </TabsList>
      </Tabs>

      <form onSubmit={onSubmit} className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-1.5">
            <Label htmlFor="full-name" required>
              Full name
            </Label>
            <Input
              id="full-name"
              type="text"
              placeholder="Jane Doe"
              autoComplete="name"
              value={fullName}
              disabled={isSubmitting}
              onValueChange={onFullNameChange}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="email" required>
            Email address
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            disabled={isSubmitting}
            onValueChange={onEmailChange}
          />
        </div>

        {error && <Banner variant="danger" size="sm" description={error} />}

        <Button
          type="submit"
          variant="primary"
          className="w-full justify-center"
          disabled={isSubmitting}
          loading={isSubmitting}
        >
          Send verification code
        </Button>
      </form>
    </div>
  );
};
