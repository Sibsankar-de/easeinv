import bcrypt from "bcrypt";
import crypto from "crypto";

export const hashPassword = (password: string): Promise<string> =>
  bcrypt.hash(password, 10);

export const comparePassword = (
  plain: string,
  hash: string,
): Promise<boolean> => bcrypt.compare(plain, hash);

export const hashStringSha = (input: string): string => {
  return crypto.createHash("sha256").update(input).digest("hex");
};

export const compareStringSha = (plain: string, hash: string): boolean => {
  return hashStringSha(plain) === hash;
};

export const timingSafeHashEqual = (hashA: string, hashB: string): boolean => {
  const bufA = Buffer.from(hashA, "hex");
  const bufB = Buffer.from(hashB, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};
