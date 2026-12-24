import type {
  ApiKey,
  Store,
  StoreKey,
  StoreSettings,
  StoreUserRole,
  User,
} from "@prisma/client";

export type StoreWithSettings = Store & {
  settings?: StoreSettings | null;
};

export interface CustomerAuthContext {
  ticket: string;
  redirectUrl: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: User;
      store?: StoreWithSettings;
      storeUserRole?: StoreUserRole;
      apiKey?: ApiKey;
      storeKey?: StoreKey;
      customerAuth?: CustomerAuthContext;
    }
  }
}
