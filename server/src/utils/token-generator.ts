import { randomBytes, randomInt } from "crypto";

export const generateSecureToken = (bits: number): string => {
  const bytes = bits / 8;
  return randomBytes(bytes).toString("hex");
};

export const generateOtp = (digits: number = 6): string => {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return randomInt(min, max).toString();
};
