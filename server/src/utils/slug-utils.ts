import crypto from "crypto";

export const toBaseSlug = (title: string, fallback = "item"): string => {
  const slug = title
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/&/g, " ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-");
  return slug || fallback;
};

const randomSlugSuffix = (length = 4): string =>
  crypto
    .randomBytes(Math.ceil(length / 2))
    .toString("hex")
    .slice(0, length);

export const generateUniqueSlug = async (
  title: string,
  exists: (candidate: string) => Promise<boolean>,
  fallback = "item",
): Promise<string> => {
  const baseSlug = toBaseSlug(title, fallback);
  let candidate = baseSlug;

  while (await exists(candidate)) {
    candidate = `${baseSlug}-${randomSlugSuffix(4)}`;
  }

  return candidate;
};
