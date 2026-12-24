import { Prisma, StoreKeyEnvironment } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { prisma } from "../lib/prisma";
import { env } from "../configs/env";
import { generateSecureToken } from "../utils/token-generator";
import { addDays } from "../utils/date-utils";
import { ApiError } from "../utils/apiErrorHandler";
import {
  StoreKeyDto,
  storeKeySelect,
  toStoreKeyDto,
} from "../dto/storeKey.dto";

export const STORE_KEY_PREFIX = "sk_store_";

const generateStoreKey = () => STORE_KEY_PREFIX + generateSecureToken(256);

export const createOrGetStoreKey = async (
  storeId: string,
  environment: StoreKeyEnvironment,
): Promise<{ storeKey: StoreKeyDto; created: boolean }> => {
  const existing = await prisma.storeKey.findUnique({
    where: { storeId_environment: { storeId, environment } },
    select: storeKeySelect,
  });
  if (existing) {
    return { storeKey: toStoreKeyDto(existing), created: false };
  }

  try {
    const storeKey = await prisma.storeKey.create({
      data: {
        storeId,
        environment,
        key: generateStoreKey(),
        rotationAt: addDays(new Date(), env.STORE_KEY_ROTATION_PERIOD),
      },
      select: storeKeySelect,
    });
    return { storeKey: toStoreKeyDto(storeKey), created: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const concurrent = await prisma.storeKey.findUnique({
        where: { storeId_environment: { storeId, environment } },
        select: storeKeySelect,
      });
      if (concurrent) {
        return { storeKey: toStoreKeyDto(concurrent), created: false };
      }
    }
    throw error;
  }
};

export const getStoreKey = async (
  storeId: string,
  environment: StoreKeyEnvironment,
): Promise<StoreKeyDto> => {
  const storeKey = await prisma.storeKey.findUnique({
    where: { storeId_environment: { storeId, environment } },
    select: storeKeySelect,
  });
  if (!storeKey) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Store key not found.");
  }
  return toStoreKeyDto(storeKey);
};
