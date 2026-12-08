"use client";

import { useContext, useState } from "react";
import { Lock, Mail, User } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import Link from "next/link";
import { toast } from "@/utils/toast";
import AuthContext from "@/contexts/AuthContext";
import { GoogleIcon } from "../icons/GoogleIcon";
import { Separator } from "@/components/ui/separator";
import { useTurnstile } from "@/hooks/useTurnstile";
import { TurnstileWidget } from "@/components/ui/turnstile-widget";

export const SignupForm = () => {
  const { registerUser, loginWithGoogle } = useContext(AuthContext)!;
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const { turnstileToken, setTurnstileToken, resetTurnstile, turnstileRef } =
    useTurnstile();

  const [formData, setFormData] = useState({
    userName: "",
    email: "",
    password: "",
    isAccepted: false,
  });

  function handleFormData(key: keyof typeof formData, value: any) {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  async function handleSignUp() {
    let isError = false;
    Object.keys(formData).forEach((k) => {
      if (!formData[k as keyof typeof formData] && k != "isAccepted") {
        isError = true;
        toast.error(`${k} is required`);
        return;
      }
    });

    if (isError) return;
    if (formData.password.length < 5) {
      toast.warn("Password should contain minimum of 5 characters.");
      return;
    }
    if (!formData.isAccepted) {
      toast.warn("You need to accept terms and conditions to continue");
      return;
    }

    if (!turnstileToken) {
      toast.error("Please complete the Turnstile security check");
      return;
    }

    setIsLoading(true);
    try {
      await registerUser({ ...formData, turnstileToken });
    } catch {
      resetTurnstile();
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setIsGoogleLoading(true);
    await loginWithGoogle();
  }

  return (
    <div className="bg-card rounded-xl shadow-xl p-8 ring-1 ring-foreground/10">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSignUp();
        }}
        className="space-y-4"
      >
        {/* Email Field */}
        <div className="space-y-2">
          <Label htmlFor="username" required>
            Full name
          </Label>
          <div className="relative">
            <Input
              id="username"
              type="text"
              value={formData.userName}
              onValueChange={(e) => handleFormData("userName", e)}
              placeholder="Enter your name"
              icon={<User className="w-5 h-5 text-muted-foreground/80" />}
              required
              disabled={isLoading || isGoogleLoading}
            />
          </div>
        </div>
        {/* Email Field */}
        <div className="space-y-2">
          <Label htmlFor="email" required>
            Email Address
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              value={formData.email}
              onValueChange={(e) => handleFormData("email", e)}
              placeholder="Enter your email"
              icon={<Mail className="w-5 h-5 text-muted-foreground/80" />}
              required
              disabled={isLoading || isGoogleLoading}
            />
          </div>
        </div>

        {/* Password Field */}
        <div className="space-y-2">
          <Label htmlFor="password" required>
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={"password"}
              value={formData.password}
              onValueChange={(e) => handleFormData("password", e)}
              placeholder="Enter your password"
              icon={<Lock className="w-5 h-5 text-muted-foreground/80" />}
              required
              disabled={isLoading || isGoogleLoading}
            />
          </div>
        </div>

        {/* Remember Me & Forgot Password */}
        <div className="flex items-center">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="remember"
              checked={formData.isAccepted}
              onCheckedChange={(checked) => handleFormData("isAccepted", checked)}
            />
            <label
              htmlFor="remember"
              className="text-sm text-foreground/80 cursor-pointer"
            >
              Accept{" "}
              <Link
                href={"/terms-of-service"}
                target="_blank"
                className="text-primary"
              >
                Terms & conditions.
              </Link>
            </label>
          </div>
        </div>

        {/* Turnstile Widget */}
        <TurnstileWidget
          ref={turnstileRef}
          onVerify={(token) => setTurnstileToken(token)}
          onExpire={() => setTurnstileToken("")}
          onError={() => setTurnstileToken("")}
        />

        {/* Login Button */}
        <Button
          type="submit"
          className="w-full justify-center"
          disabled={isLoading || isGoogleLoading || !turnstileToken}
          loading={isLoading}
        >
          Sign Up
        </Button>

        {/* Divider */}
        <Separator text="Or continue with" className="my-7" />

        {/* Google Button */}
        <Button
          variant="outline"
          className="w-full justify-center"
          disabled={isLoading || isGoogleLoading}
          loading={isGoogleLoading}
          onClick={handleGoogleLogin}
        >
          <GoogleIcon />
          Google
        </Button>
      </form>
    </div>
  );
};
