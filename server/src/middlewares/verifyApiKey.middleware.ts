import { NextFunction, Request, Response } from "express";
import { ApiKey, ApiKeyStatus, Store, StoreKey, User } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { ApiError } from "../utils/apiErrorHandler";
import { prisma } from "../lib/prisma";
import { ApiKeyScope } from "../enums/apiKey.enum";
import { StoreWithSettings } from "../types/express";
import { assertStoreActive } from "../services/store.service";
import { STORE_KEY_PREFIX } from "../services/storeKey.service";

export type ApiKeyWithRelations = ApiKey & {
  store: StoreWithSettings;
  user: User;
};

export const apiKeyInclude = {
  store: { include: { settings: true } },
  user: true,
} as const;

export const extractHeaderApiKey = (req: Request): string | undefined => {
  const authHeader = req.headers["authorization"];
  return (
    (authHeader && authHeader.split(" ")[1]) ||
    (req.headers["x-api-key"] as string | undefined)
  );
};

export const assertValidApiKey = (
  apikeyDoc: ApiKeyWithRelations | null,
  expectedStoreId?: string,
): ApiKeyWithRelations => {
  if (!apikeyDoc) {
    throw new ApiError(StatusCodes.UNAUTHORIZED, "Invalid API key");
  }

  if (apikeyDoc.status !== ApiKeyStatus.ACTIVE) {
    throw new ApiError(StatusCodes.UNAUTHORIZED, "API key is not active");
  }

  if (apikeyDoc.expiresAt && apikeyDoc.expiresAt < new Date()) {
    throw new ApiError(StatusCodes.UNAUTHORIZED, "API key has expired");
  }

  assertStoreActive(apikeyDoc.store);

  if (expectedStoreId && apikeyDoc.storeId !== expectedStoreId) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      "API key does not belong to the specified store",
    );
  }

  return apikeyDoc;
};

export const hasApiKeyScope = (
  apiKey: Pick<ApiKey, "scopes">,
  allowedScopes: (ApiKeyScope | string)[],
): boolean => {
  const keyScopes = apiKey.scopes || [];
  return keyScopes.some(
    (scope) => scope === ApiKeyScope.ADMIN || allowedScopes.includes(scope),
  );
};

export const assertApiKeyScope = (
  apiKey: Pick<ApiKey, "scopes">,
  allowedScopes: (ApiKeyScope | string)[],
): void => {
  if (!hasApiKeyScope(apiKey, allowedScopes)) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      "Insufficient permissions: Missing required API key scope",
    );
  }
};

export const assertExternalCustomerAuthEnabled = (
  store: StoreWithSettings,
): void => {
  if (!store.settings?.enableExternalCustomerAuth) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      "External customer registration and authentication is disabled for this store.",
    );
  }
};

export const validateApiKeyByValue = async (
  key: string | undefined,
  options?: {
    expectedStoreId?: string;
    requiredScopes?: (ApiKeyScope | string)[];
  },
): Promise<ApiKeyWithRelations> => {
  if (!key) {
    throw new ApiError(StatusCodes.UNAUTHORIZED, "API key is missing");
  }

  const apikeyDoc = await prisma.apiKey.findUnique({
    where: { key },
    include: apiKeyInclude,
  });

  const validKey = assertValidApiKey(apikeyDoc, options?.expectedStoreId);
  if (options?.requiredScopes) {
    assertApiKeyScope(validKey, options.requiredScopes);
  }

  return validKey;
};

export const verifyStoreKey = async (
  key: string,
): Promise<StoreKey & { store: Store & { owner: User } }> => {
  const storeKeyDoc = await prisma.storeKey.findUnique({
    where: { key },
    include: { store: { include: { settings: true, owner: true } } },
  });

  if (!storeKeyDoc) {
    throw new ApiError(StatusCodes.UNAUTHORIZED, "Invalid API key");
  }

  assertStoreActive(storeKeyDoc.store);
  return storeKeyDoc;
};

export const verifyApiKey = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const key = extractHeaderApiKey(req);
    if (!key) {
      throw new ApiError(StatusCodes.UNAUTHORIZED, "API key is missing");
    }

    if (key.startsWith(STORE_KEY_PREFIX)) {
      const storeKeyDoc = await verifyStoreKey(key);
      req.store = storeKeyDoc.store;
      req.user = storeKeyDoc.store.owner;
      req.storeKey = storeKeyDoc;
      return next();
    }

    const apikeyDoc = await validateApiKeyByValue(key);
    req.store = apikeyDoc.store;
    req.user = apikeyDoc.user;
    req.apiKey = apikeyDoc;
    next();
  } catch (error) {
    next(error);
  }
};

export const verifyApiKeyScope = (allowedScopes: (ApiKeyScope | string)[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.storeKey) {
        return next();
      }
      if (!req.apiKey) {
        throw new ApiError(StatusCodes.UNAUTHORIZED, "API key is required");
      }
      assertApiKeyScope(req.apiKey, allowedScopes);
      next();
    } catch (error) {
      next(error);
    }
  };
};

/** A key used in a browser is visible to every visitor, so it must not reach customer data. */
export const verifyServerOnlyKey = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (req.apiKey?.allowClientRequest) {
    return next(
      new ApiError(
        StatusCodes.FORBIDDEN,
        "Orders can only be read with a server-side API key. Use a key that does not allow client requests.",
      ),
    );
  }
  next();
};

export const verifyExternalCustomerAuthEnabled = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.store) {
      throw new ApiError(StatusCodes.UNAUTHORIZED, "API key is required");
    }

    assertExternalCustomerAuthEnabled(req.store);
    next();
  } catch (error) {
    next(error);
  }
};
