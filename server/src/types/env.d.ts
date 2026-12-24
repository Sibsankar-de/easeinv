declare namespace NodeJS {
  interface ProcessEnv {
    PORT?: string;
    CORS_ORIGIN: string;
    CLIENT_URL: string;
    COOKIE_DOMAIN: string;
    DB_HOST: string;
    DB_PORT: string;
    DB_USER: string;
    DB_PASSWORD: string;
    DB_NAME: string;
    DB_SSL: string;
    ACCESS_TOKEN_SECRET: string;
    REFRESH_TOKEN_SECRET: string;
    ACCESS_TOKEN_EXPIRY: any;
    REFRESH_TOKEN_EXPIRY: any;
    PASSWORD_RESET_TOKEN_SECRET: string;
    S3_ENDPOINT: string;
    S3_REGION: string;
    S3_ACCESS_KEY_ID: string;
    S3_SECRET_ACCESS_KEY: string;
    S3_BUCKET: string;
    S3_PUBLIC_URL?: string;
    S3_FORCE_PATH_STYLE?: string;
    GOOGLE_CALLBACK_URL: string;
    GOOGLE_CLIENT_ID: string;
    GOOGLE_CLIENT_SECRET: string;
    ACCESS_TOKEN_COOKIE_EXPIRY: number;
    REFRESH_TOKEN_COOKIE_EXPIRY: number;
    SMTP_HOST: string;
    SMTP_PORT: string;
    SMTP_SECURE: string;
    SMTP_USER: string;
    SMTP_PASS: string;
    RABBITMQ_CONNECTION_URI: string;
    RABBITMQ_EMAIL_QUEUE: string;
    CLOUDFLARE_TURNSTILE_SECRET: string;
  }
}
