import { CustomerSource } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { prisma } from "../lib/prisma";
import { getRedisClient } from "../lib/redis";
import { env } from "../configs/env";
import { clientPages } from "../constants/client.constant";
import { redisKey } from "../constants/redis.constants";
import { ApiError } from "../utils/apiErrorHandler";
import { generateOtp, generateSecureToken } from "../utils/token-generator";
import { hashStringSha, timingSafeHashEqual } from "../utils/hash-utils";
import { validateHttpUrl } from "../utils/url-utils";
import { createModuleLogger } from "../utils/logger";
import { StoreWithSettings } from "../types/express";
import { assertExternalCustomerAuthEnabled } from "../middlewares/verifyApiKey.middleware";
import { getActiveStoreById } from "./store.service";
import { createCustomer } from "./customer.service";
import { sendCustomerOtpEmail } from "./transactionalEmail.service";
import { toCustomerDto } from "../dto/customer.dto";
import {
  CustomerAuthInitiateDTO,
  CustomerAuthMode,
  CustomerAuthVerifyOtpDTO,
} from "../schemas/customerAuth.schema";

const log = createModuleLogger(import.meta.url);

export interface AuthTicketData {
  storeId: string;
  redirectUrl: string;
  createdAt: string;
}

interface OtpChallengeData {
  storeId: string;
  customerId: string;
  email: string;
  otpHash: string;
  redirectUrl: string;
  attempts: number;
  createdAt: string;
}

interface CustomerSessionData {
  storeId: string;
  customerId: string;
  email: string;
  createdAt: string;
  expiresAt: string;
}

export const createCustomerAuthTicket = async (
  storeId: string,
  redirectUrl: string,
): Promise<string> => {
  const redis = getRedisClient();
  const ticket = "cat_" + generateSecureToken(256);

  const payload: AuthTicketData = {
    storeId,
    redirectUrl,
    createdAt: new Date().toISOString(),
  };

  await redis.set(
    redisKey.customerAuthTicket(ticket),
    JSON.stringify(payload),
    "EX",
    env.CUSTOMER_AUTH_TICKET_EXPIRY,
  );

  return ticket;
};

export const getCustomerAuthTicket = async (
  ticket: string,
): Promise<AuthTicketData> => {
  const redis = getRedisClient();
  const raw = await redis.get(redisKey.customerAuthTicket(ticket));
  if (!raw) {
    throw new ApiError(
      StatusCodes.UNAUTHORIZED,
      "Authentication session link is invalid or has expired",
    );
  }
  return JSON.parse(raw) as AuthTicketData;
};

const deliverOtpEmail = async (params: {
  store: StoreWithSettings;
  email: string;
  customerName: string;
  otp: string;
  keysToCleanOnFailure: string[];
}): Promise<void> => {
  const { store, email, customerName, otp, keysToCleanOnFailure } = params;
  const storeName = store.settings?.invoiceStoreName || store.name;
  const expiryMinutes = Math.max(
    1,
    Math.round(env.CUSTOMER_AUTH_OTP_EXPIRY / 60),
  );

  try {
    await sendCustomerOtpEmail({
      email,
      customerName,
      storeName,
      otp,
      expiryMinutes,
    });
  } catch (error) {
    await getRedisClient().del(...keysToCleanOnFailure);
    log.error(`Failed to send customer OTP email: ${error}`);
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Failed to send verification code email. Please try again.",
    );
  }
};

/**
 * Create a short-lived authentication ticket and return the hosted customer auth page URL.
 */
export const createCustomerAuthLink = async (params: {
  store: StoreWithSettings;
  redirectUrl?: string;
}) => {
  const { store, redirectUrl } = params;
  const validRedirectUrl = validateHttpUrl(redirectUrl, "redirect_url");

  const ticket = await createCustomerAuthTicket(store.id, validRedirectUrl);
  const authUrl = clientPages.constructCustomerAuthPageUrl(ticket);

  return {
    authUrl,
    ticket,
    redirectUrl: validRedirectUrl,
    expiresIn: env.CUSTOMER_AUTH_TICKET_EXPIRY,
  };
};

/**
 * Initiate login/signup flow, optionally create the customer record, and email an OTP.
 */
export const initiateCustomerAuth = async (
  mode: CustomerAuthMode,
  body: CustomerAuthInitiateDTO,
  context: {
    store: StoreWithSettings;
    ticket: string;
    redirectUrl: string;
  },
) => {
  const { store, ticket, redirectUrl } = context;
  const storeId = store.id;
  const email = body.email.trim().toLowerCase();

  const redis = getRedisClient();
  const cooldownKey = redisKey.customerAuthOtpCooldown(storeId, email);
  const existingCooldown = await redis.ttl(cooldownKey);
  if (existingCooldown > 0) {
    throw new ApiError(
      StatusCodes.TOO_MANY_REQUESTS,
      `Please wait ${existingCooldown} seconds before requesting a new code.`,
    );
  }

  let customer = await prisma.customer.findFirst({
    where: {
      storeId,
      email: { equals: email, mode: "insensitive" },
    },
  });

  let isNewCustomer = false;

  if (mode === "signup") {
    if (!customer) {
      if (!body.fullName || !body.fullName.trim()) {
        throw new ApiError(
          StatusCodes.BAD_REQUEST,
          "Full name is required for sign up",
        );
      }

      const created = await createCustomer(
        storeId,
        {
          name: body.fullName.trim(),
          email,
        },
        CustomerSource.EXTERNAL,
      );

      customer = await prisma.customer.findFirst({
        where: { id: created.id, storeId },
      });
      isNewCustomer = true;
    }
  } else if (!customer) {
    throw new ApiError(
      StatusCodes.NOT_FOUND,
      "No customer account found with this email for this store. Please sign up first.",
    );
  }

  if (!customer) {
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Failed to resolve customer account",
    );
  }

  const otp = generateOtp();
  const challengeId = "ch_" + generateSecureToken(128);
  const otpKey = redisKey.customerAuthOtp(challengeId);

  const challengeData: OtpChallengeData = {
    storeId,
    customerId: customer.id,
    email,
    otpHash: hashStringSha(otp),
    redirectUrl,
    attempts: 0,
    createdAt: new Date().toISOString(),
  };

  await redis.set(
    otpKey,
    JSON.stringify(challengeData),
    "EX",
    env.CUSTOMER_AUTH_OTP_EXPIRY,
  );
  await redis.set(
    cooldownKey,
    "1",
    "EX",
    env.CUSTOMER_AUTH_OTP_RESEND_COOLDOWN,
  );

  await deliverOtpEmail({
    store,
    email,
    customerName: customer.name,
    otp,
    keysToCleanOnFailure: [otpKey, cooldownKey],
  });

  return {
    challengeId,
    email,
    mode,
    isNewCustomer,
    ticket,
    expiresIn: env.CUSTOMER_AUTH_OTP_EXPIRY,
    resendCooldown: env.CUSTOMER_AUTH_OTP_RESEND_COOLDOWN,
  };
};

/**
 * Verify an OTP challenge, create a Redis session (2d expiry), and return the redirect URL with token.
 */
export const verifyCustomerOtp = async (body: CustomerAuthVerifyOtpDTO) => {
  const redis = getRedisClient();
  const otpKey = redisKey.customerAuthOtp(body.challengeId);

  const raw = await redis.get(otpKey);
  if (!raw) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Verification code has expired or is invalid. Please request a new code.",
    );
  }

  const challenge = JSON.parse(raw) as OtpChallengeData;

  const store = await getActiveStoreById(challenge.storeId);
  assertExternalCustomerAuthEnabled(store);

  if (challenge.attempts >= env.CUSTOMER_AUTH_OTP_MAX_ATTEMPTS) {
    await redis.del(otpKey);
    throw new ApiError(
      StatusCodes.TOO_MANY_REQUESTS,
      "Too many invalid attempts. Please request a new verification code.",
    );
  }

  if (!timingSafeHashEqual(hashStringSha(body.otp), challenge.otpHash)) {
    const remainingTtl = await redis.ttl(otpKey);
    challenge.attempts += 1;

    if (challenge.attempts >= env.CUSTOMER_AUTH_OTP_MAX_ATTEMPTS) {
      await redis.del(otpKey);
      throw new ApiError(
        StatusCodes.TOO_MANY_REQUESTS,
        "Too many invalid attempts. Please request a new verification code.",
      );
    }

    if (remainingTtl > 0) {
      await redis.set(otpKey, JSON.stringify(challenge), "EX", remainingTtl);
    }

    const attemptsLeft =
      env.CUSTOMER_AUTH_OTP_MAX_ATTEMPTS - challenge.attempts;
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      `Invalid verification code. ${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} remaining.`,
    );
  }

  const customer = await prisma.customer.findFirst({
    where: { id: challenge.customerId, storeId: challenge.storeId },
  });
  if (!customer) {
    await redis.del(otpKey);
    throw new ApiError(StatusCodes.NOT_FOUND, "Customer account not found");
  }

  const keysToDelete = [otpKey];
  if (body.ticket) {
    keysToDelete.push(redisKey.customerAuthTicket(body.ticket));
  }
  await redis.del(...keysToDelete);

  const sessionToken = "cses_" + generateSecureToken(256);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + env.CUSTOMER_AUTH_SESSION_EXPIRY * 1000,
  );

  const sessionData: CustomerSessionData = {
    storeId: challenge.storeId,
    customerId: customer.id,
    email: challenge.email,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  await redis.set(
    redisKey.customerAuthSession(sessionToken),
    JSON.stringify(sessionData),
    "EX",
    env.CUSTOMER_AUTH_SESSION_EXPIRY,
  );

  const redirectUrlObj = new URL(challenge.redirectUrl);
  redirectUrlObj.searchParams.set("token", sessionToken);

  return {
    token: sessionToken,
    redirectUrl: redirectUrlObj.toString(),
    expiresAt: expiresAt.toISOString(),
    expiresIn: env.CUSTOMER_AUTH_SESSION_EXPIRY,
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email ?? challenge.email,
    },
  };
};

/**
 * Validate a customer session token stored in Redis and return customer details.
 */
export const verifyCustomerSession = async (
  storeId: string,
  sessionToken: string | undefined,
) => {
  if (!sessionToken || !sessionToken.trim()) {
    throw new ApiError(
      StatusCodes.UNAUTHORIZED,
      "Customer session token is required",
    );
  }

  const redis = getRedisClient();
  const raw = await redis.get(
    redisKey.customerAuthSession(sessionToken.trim()),
  );
  if (!raw) {
    throw new ApiError(
      StatusCodes.UNAUTHORIZED,
      "Invalid or expired customer session token",
    );
  }

  const session = JSON.parse(raw) as CustomerSessionData;
  if (session.storeId !== storeId) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      "Session token does not belong to this store",
    );
  }

  const customer = await prisma.customer.findFirst({
    where: { id: session.customerId, storeId },
    include: { invoices: { select: { id: true, dueAmount: true } } },
  });

  if (!customer) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Customer not found");
  }

  const dueCount = customer.invoices.filter((inv) => inv.dueAmount > 0).length;

  return {
    customer: toCustomerDto(customer, customer.invoices.length, dueCount),
    expiresAt: session.expiresAt,
  };
};

/**
 * Revoke a customer session token from Redis.
 */
export const revokeCustomerSession = async (
  storeId: string,
  sessionToken: string | undefined,
) => {
  if (!sessionToken || !sessionToken.trim()) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Customer session token is required",
    );
  }

  const redis = getRedisClient();
  const key = redisKey.customerAuthSession(sessionToken.trim());
  const raw = await redis.get(key);
  if (!raw) {
    return;
  }

  const session = JSON.parse(raw) as CustomerSessionData;
  if (session.storeId !== storeId) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      "Session token does not belong to this store",
    );
  }

  await redis.del(key);
};
