export const REDIS_KEYS = {
  CUSTOMER_AUTH_TICKET_PREFIX: "customer_auth:ticket:",
  CUSTOMER_AUTH_OTP_PREFIX: "customer_auth:otp:",
  CUSTOMER_AUTH_OTP_COOLDOWN_PREFIX: "customer_auth:otp_cooldown:",
  CUSTOMER_AUTH_SESSION_PREFIX: "customer_auth:session:",
} as const;

export const redisKey = {
  customerAuthTicket: (ticket: string) =>
    `${REDIS_KEYS.CUSTOMER_AUTH_TICKET_PREFIX}${ticket}`,
  customerAuthOtp: (challengeId: string) =>
    `${REDIS_KEYS.CUSTOMER_AUTH_OTP_PREFIX}${challengeId}`,
  customerAuthOtpCooldown: (storeId: string, email: string) =>
    `${REDIS_KEYS.CUSTOMER_AUTH_OTP_COOLDOWN_PREFIX}${storeId}:${email}`,
  customerAuthSession: (sessionToken: string) =>
    `${REDIS_KEYS.CUSTOMER_AUTH_SESSION_PREFIX}${sessionToken}`,
} as const;
