import { z } from "zod";

export const customerAuthModeSchema = z.enum(["login", "signup"]);

export const customerAuthInitiateSchema = z.object({
  email: z.string().trim().email("Valid email address is required"),
  fullName: z.string().trim().min(1, "Full name is required").optional(),
});

export const customerAuthVerifyOtpSchema = z.object({
  challengeId: z.string().trim().min(1, "Challenge ID is required"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit code"),
  ticket: z.string().trim().min(1).optional(),
});

export type CustomerAuthMode = z.infer<typeof customerAuthModeSchema>;
export type CustomerAuthInitiateDTO = z.infer<
  typeof customerAuthInitiateSchema
>;
export type CustomerAuthVerifyOtpDTO = z.infer<
  typeof customerAuthVerifyOtpSchema
>;
