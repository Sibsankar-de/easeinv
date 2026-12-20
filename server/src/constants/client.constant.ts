import { env } from "../configs/env";

const FRONTEND_URL = env.CLIENT_URL;

export const clientPages = {
  BASE_URL: FRONTEND_URL,
  PROFILE_PAGE: `${FRONTEND_URL}/profile`,

  constructPageUrl: (path: string) => `${FRONTEND_URL}${path}`,

  getStoreInvitePage: (invitationToken: string) =>
    `${FRONTEND_URL}/store-invite?token=${invitationToken}`,

  constructStorePageUrl: (storeId: string, path: string = "/") =>
    `${FRONTEND_URL}/stores/${storeId}${path}`,

  constructEmailVerificationPageUrl: (token: string) =>
    `${FRONTEND_URL}/verify-email?token=${token}`,

  constructPasswordResetPageUrl: (token: string) =>
    `${FRONTEND_URL}/reset-password?tab=reset&token=${token}`,

  constructProductEditPageUrl: (storeId: string, productId: string) =>
    clientPages.constructStorePageUrl(
      storeId,
      `/inventory/product/${productId}/edit`,
    ),

  constructCustomerAuthPageUrl: (ticket: string) => {
    const url = new URL(`${FRONTEND_URL}/customer-auth`);
    url.searchParams.set("ticket", ticket);
    return url.toString();
  },

  constructReviewPageUrl: (token: string) => {
    const url = new URL(`${FRONTEND_URL}/review`);
    url.searchParams.set("token", token);
    return url.toString();
  },
} as const;

export const clientAssets = {
  LOGO_FULL: `${FRONTEND_URL}/easeinv-logo-full.png`,
} as const;
