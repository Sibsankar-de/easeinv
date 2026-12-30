import dotenv from "dotenv";

dotenv.config({
  path: ".env",
});

const parseBoolean = (
  value: string | undefined,
  _default: boolean = false,
): boolean => (value ? value === "true" : _default);

export const env = {
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT || 4000,
  APP_DEBUG: parseBoolean(process.env.APP_DEBUG, true),

  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:3000",
  CLIENT_URL: process.env.CLIENT_URL || "https://easeinv.app",
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || "localhost",

  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: Number(process.env.DB_PORT || 5432),
  DB_USER: process.env.DB_USER || "admin",
  DB_PASSWORD: process.env.DB_PASSWORD || "root",
  DB_NAME: process.env.DB_NAME || "easeinv",
  DB_SSL: parseBoolean(process.env.DB_SSL, true),

  ACCESS_TOKEN_SECRET: process.env.ACCESS_TOKEN_SECRET,
  ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXPIRY,

  REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXPIRY || 10,

  ACCESS_TOKEN_COOKIE_EXPIRY: process.env.ACCESS_TOKEN_COOKIE_EXPIRY,
  REFRESH_TOKEN_COOKIE_EXPIRY: process.env.REFRESH_TOKEN_COOKIE_EXPIRY,

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_CALLBACK_URL: process.env.GOOGLE_CALLBACK_URL,

  S3_ENDPOINT: process.env.S3_ENDPOINT || "http://localhost:8333",
  S3_REGION: process.env.S3_REGION || "us-east-1",
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID || "",
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY || "",
  S3_BUCKET: process.env.S3_BUCKET || "easeinv",
  S3_PUBLIC_URL: process.env.S3_PUBLIC_URL || "",
  S3_FORCE_PATH_STYLE: parseBoolean(process.env.S3_FORCE_PATH_STYLE, true),

  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: Number(process.env.SMTP_PORT),
  SMTP_SECURE: parseBoolean(process.env.SMTP_SECURE),
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,

  MAIL_FROM: process.env.MAIL_FROM,

  EMAIL_RETRY_COUNT: 5,

  RABBITMQ_CONNECTION_URI: process.env.RABBITMQ_CONNECTION_URI,
  RABBITMQ_EMAIL_QUEUE: process.env.RABBITMQ_EMAIL_QUEUE || "email_queue",
  RABBITMQ_NOTIFICATION_QUEUE:
    process.env.RABBITMQ_NOTIFICATION_QUEUE || "notification_queue",
  RABBITMQ_ELASTICSEARCH_QUEUE:
    process.env.RABBITMQ_ELASTICSEARCH_QUEUE || "elasticsearch_queue",
  WEB_BUILDER_JOB_QUEUE:
    process.env.WEB_BUILDER_JOB_QUEUE || "web_builder_job_queue",
  WEB_BUILDER_EVENT_QUEUE:
    process.env.WEB_BUILDER_EVENT_QUEUE || "event_stream_queue",
  WEB_BUILDER_USER_EVENT_QUEUE:
    process.env.WEB_BUILDER_USER_EVENT_QUEUE || "user_event_queue",
  DEPLOYMENT_JOB_QUEUE:
    process.env.DEPLOYMENT_JOB_QUEUE || "deployment_job_queue",
  DEPLOYMENT_EVENT_QUEUE:
    process.env.DEPLOYMENT_EVENT_QUEUE || "deployment_event_queue",

  EMAIL_VERIFICATION_TOKEN_EXPIRY: 10, // in hours
  PASSWORD_RESET_TOKEN_EXPIRY: 1, // in hours

  CLOUDFLARE_TURNSTILE_SECRET: process.env.CLOUDFLARE_TURNSTILE_SECRET,

  SUPPORT_EMAIL: "support@easeinv.app",

  ELASTICSEARCH_URL: process.env.ELASTICSEARCH_URL || "http://localhost:9200",
  ELASTICSEARCH_PRODUCTS_INDEX:
    process.env.ELASTICSEARCH_PRODUCTS_INDEX || "products",
  ELASTICSEARCH_CUSTOMERS_INDEX:
    process.env.ELASTICSEARCH_CUSTOMERS_INDEX || "customers",

  REDIS_URL: process.env.REDIS_URL || "",
  REDIS_HOST: process.env.REDIS_HOST || "localhost",
  REDIS_PORT: Number(process.env.REDIS_PORT || 6379),
  REDIS_PASSWORD: process.env.REDIS_PASSWORD || undefined,

  CUSTOMER_AUTH_OTP_EXPIRY: Number(process.env.CUSTOMER_AUTH_OTP_EXPIRY || 600), // 10 minutes in seconds
  CUSTOMER_AUTH_OTP_MAX_ATTEMPTS: Number(
    process.env.CUSTOMER_AUTH_OTP_MAX_ATTEMPTS || 5,
  ),
  CUSTOMER_AUTH_OTP_RESEND_COOLDOWN: Number(
    process.env.CUSTOMER_AUTH_OTP_RESEND_COOLDOWN || 30,
  ), // in seconds
  CUSTOMER_AUTH_SESSION_EXPIRY: Number(
    process.env.CUSTOMER_AUTH_SESSION_EXPIRY || 172800,
  ), // 2 days in seconds
  CUSTOMER_AUTH_TICKET_EXPIRY: Number(
    process.env.CUSTOMER_AUTH_TICKET_EXPIRY || 900,
  ), // 15 minutes in seconds

  REVIEW_TOKEN_EXPIRY_DAYS: Number(process.env.REVIEW_TOKEN_EXPIRY_DAYS || 90),
  STORE_KEY_ROTATION_PERIOD: Number(
    process.env.STORE_KEY_ROTATION_PERIOD || 2,
  ), // in days
} as const;
