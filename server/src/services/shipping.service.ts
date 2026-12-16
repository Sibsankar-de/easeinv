import { prisma } from "../lib/prisma";
import { ApiError } from "../utils/apiErrorHandler";
import { StatusCodes } from "http-status-codes";
import { paginate } from "../utils/paginate";
import { Prisma, ShippingRuleType, ShippingZoneType } from "@prisma/client";
import {
  prismaTransaction,
  TransactionClient,
} from "../utils/transactionHandler";
import {
  CheckDeliverabilityDto,
  ShippingAddressDto,
  ShippingProfileCreateUpdateDto,
  ShippingProfileQueryDto,
  ShippingRuleCreateUpdateDto,
  ShippingZoneCreateUpdateDto,
} from "../schemas/shipping.schema";
import {
  ProductDeliverabilityResponseDto,
  ShippingCalculationResponseDto,
  ShippingProfileWithCounts,
  toShippingCalculationResponseDto,
  toShippingProfileDto,
  toShippingProfileSummaryDto,
  toShippingRuleDto,
  toShippingZoneDto,
} from "../dto/shipping.dto";

const profileInclude = {
  zones: {
    include: { rules: true },
    orderBy: { createdAt: "asc" as const },
  },
  rules: {
    orderBy: { createdAt: "asc" as const },
  },
  products: {
    include: {
      product: {
        include: {
          thumbnailImage: true,
        },
      },
    },
    orderBy: { createdAt: "desc" as const },
  },
};

export const getPopulatedShippingProfileById = async (
  profileId: string,
  storeId: string,
) => {
  const profile = await prisma.shippingProfile.findFirst({
    where: { id: profileId, storeId },
    include: profileInclude,
  });

  if (!profile) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping profile not found");
  }

  return profile;
};

export const createShippingProfile = async (
  storeId: string,
  data: ShippingProfileCreateUpdateDto,
) =>
  prismaTransaction(async (tx) => {
    const { name, description, isDefault, isActive, fallbackRate } = data;

    if (isDefault) {
      await tx.shippingProfile.updateMany({
        where: { storeId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const profile = await tx.shippingProfile.create({
      data: {
        storeId,
        name,
        description: description ?? null,
        isDefault: isDefault ?? false,
        isActive: isActive ?? true,
        fallbackRate: fallbackRate ?? 0,
      },
      include: profileInclude,
    });

    return toShippingProfileDto(profile);
  });

export const getShippingProfiles = async (
  storeId: string,
  queryDto: ShippingProfileQueryDto,
) => {
  const { page, limit, query, isActive, sortBy, sortOrder } = queryDto;

  const where: Prisma.ShippingProfileWhereInput = { storeId };

  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { description: { contains: query, mode: "insensitive" } },
    ];
  }

  if (isActive !== undefined) {
    where.isActive = isActive;
  }

  const orderBy: Prisma.ShippingProfileOrderByWithRelationInput = {
    [sortBy]: sortOrder,
  };

  const result = await paginate(
    prisma.shippingProfile,
    where,
    orderBy,
    { page, limit },
    {
      _count: {
        select: { zones: true, rules: true, products: true },
      },
    },
  );

  return {
    ...result,
    docs: (result.docs as ShippingProfileWithCounts[]).map(
      toShippingProfileSummaryDto,
    ),
  };
};

export const getShippingProfileById = async (
  storeId: string,
  profileId: string,
) => {
  const profile = await getPopulatedShippingProfileById(profileId, storeId);
  return toShippingProfileDto(profile);
};

export const updateShippingProfile = async (
  storeId: string,
  profileId: string,
  data: ShippingProfileCreateUpdateDto,
) =>
  prismaTransaction(async (tx) => {
    const existing = await tx.shippingProfile.findFirst({
      where: { id: profileId, storeId },
    });

    if (!existing) {
      throw new ApiError(StatusCodes.NOT_FOUND, "Shipping profile not found");
    }

    if (data.isDefault && !existing.isDefault) {
      await tx.shippingProfile.updateMany({
        where: { storeId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const updated = await tx.shippingProfile.update({
      where: { id: profileId },
      data: {
        name: data.name,
        description:
          data.description !== undefined ? data.description : undefined,
        isDefault: data.isDefault !== undefined ? data.isDefault : undefined,
        isActive: data.isActive !== undefined ? data.isActive : undefined,
        fallbackRate:
          data.fallbackRate !== undefined ? data.fallbackRate : undefined,
      },
      include: profileInclude,
    });

    return toShippingProfileDto(updated);
  });

export const deleteShippingProfile = async (
  storeId: string,
  profileId: string,
) => {
  const existing = await prisma.shippingProfile.findFirst({
    where: { id: profileId, storeId },
  });

  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping profile not found");
  }

  await prisma.shippingProfile.delete({ where: { id: profileId } });

  return { success: true, message: "Shipping profile deleted successfully" };
};

export const createShippingZone = async (
  storeId: string,
  profileId: string,
  data: ShippingZoneCreateUpdateDto,
) => {
  const profile = await prisma.shippingProfile.findFirst({
    where: { id: profileId, storeId },
  });

  if (!profile) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping profile not found");
  }

  const zone = await prisma.shippingZone.create({
    data: {
      profileId,
      name: data.name,
      type: data.type,
      code: data.code,
    },
    include: { rules: true },
  });

  return toShippingZoneDto(zone);
};

export const updateShippingZone = async (
  storeId: string,
  zoneId: string,
  data: ShippingZoneCreateUpdateDto,
) => {
  const zone = await prisma.shippingZone.findFirst({
    where: { id: zoneId, profile: { storeId } },
  });

  if (!zone) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping zone not found");
  }

  const updated = await prisma.shippingZone.update({
    where: { id: zoneId },
    data: {
      name: data.name,
      type: data.type,
      code: data.code,
    },
    include: { rules: true },
  });

  return toShippingZoneDto(updated);
};

export const deleteShippingZone = async (storeId: string, zoneId: string) => {
  const zone = await prisma.shippingZone.findFirst({
    where: { id: zoneId, profile: { storeId } },
  });

  if (!zone) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping zone not found");
  }

  await prisma.shippingZone.delete({ where: { id: zoneId } });

  return { success: true, message: "Shipping zone deleted successfully" };
};

export const createShippingRule = async (
  storeId: string,
  data: ShippingRuleCreateUpdateDto,
) => {
  if (!data.profileId && !data.zoneId) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Rule must belong to either a shipping profile or a shipping zone",
    );
  }

  if (data.profileId) {
    const profile = await prisma.shippingProfile.findFirst({
      where: { id: data.profileId, storeId },
    });
    if (!profile) {
      throw new ApiError(StatusCodes.NOT_FOUND, "Shipping profile not found");
    }
  }

  if (data.zoneId) {
    const zone = await prisma.shippingZone.findFirst({
      where: { id: data.zoneId, profile: { storeId } },
    });
    if (!zone) {
      throw new ApiError(StatusCodes.NOT_FOUND, "Shipping zone not found");
    }
  }

  const rule = await prisma.shippingRule.create({
    data: {
      profileId: data.profileId ?? null,
      zoneId: data.zoneId ?? null,
      name: data.name,
      type: data.type,
      rate: data.rate,
      minValue: data.minValue ?? null,
      maxValue: data.maxValue ?? null,
    },
  });

  return toShippingRuleDto(rule);
};

export const updateShippingRule = async (
  storeId: string,
  ruleId: string,
  data: ShippingRuleCreateUpdateDto,
) => {
  const rule = await prisma.shippingRule.findFirst({
    where: {
      id: ruleId,
      OR: [{ profile: { storeId } }, { zone: { profile: { storeId } } }],
    },
  });

  if (!rule) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping rule not found");
  }

  const updated = await prisma.shippingRule.update({
    where: { id: ruleId },
    data: {
      name: data.name,
      type: data.type,
      rate: data.rate,
      minValue: data.minValue !== undefined ? data.minValue : undefined,
      maxValue: data.maxValue !== undefined ? data.maxValue : undefined,
    },
  });

  return toShippingRuleDto(updated);
};

export const deleteShippingRule = async (storeId: string, ruleId: string) => {
  const rule = await prisma.shippingRule.findFirst({
    where: {
      id: ruleId,
      OR: [{ profile: { storeId } }, { zone: { profile: { storeId } } }],
    },
  });

  if (!rule) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping rule not found");
  }

  await prisma.shippingRule.delete({ where: { id: ruleId } });

  return { success: true, message: "Shipping rule deleted successfully" };
};

export const addProductsToShippingProfile = async (
  storeId: string,
  profileId: string,
  productIds: string[],
) => {
  const profile = await prisma.shippingProfile.findFirst({
    where: { id: profileId, storeId },
    select: { id: true },
  });

  if (!profile) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping profile not found");
  }

  const validProducts = await prisma.product.findMany({
    where: { storeId, id: { in: productIds } },
    select: { id: true },
  });

  if (validProducts.length === 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "No valid products found for this store",
    );
  }

  await prisma.shippingProduct.createMany({
    data: validProducts.map((p) => ({
      shippingProfileId: profileId,
      productId: p.id,
    })),
    skipDuplicates: true,
  });

  const updated = await getPopulatedShippingProfileById(profileId, storeId);
  return toShippingProfileDto(updated);
};

export const removeProductFromShippingProfile = async (
  storeId: string,
  profileId: string,
  productId: string,
) => {
  const profile = await prisma.shippingProfile.findFirst({
    where: { id: profileId, storeId },
    select: { id: true },
  });

  if (!profile) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Shipping profile not found");
  }

  await prisma.shippingProduct.deleteMany({
    where: { shippingProfileId: profileId, productId },
  });

  const updated = await getPopulatedShippingProfileById(profileId, storeId);
  return toShippingProfileDto(updated);
};

export interface ShippingLocationComponents {
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
}

const activeProfilesInclude = {
  zones: {
    include: { rules: { orderBy: { minValue: "asc" as const } } },
    orderBy: { createdAt: "asc" as const },
  },
  rules: { orderBy: { minValue: "asc" as const } },
};

const fetchActiveStoreProfiles = async (
  storeId: string,
  tx: TransactionClient = prisma,
) =>
  tx.shippingProfile.findMany({
    where: { storeId, isActive: true },
    include: activeProfilesInclude,
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });

type ActiveShippingProfile = Awaited<
  ReturnType<typeof fetchActiveStoreProfiles>
>[number];

const findMatchedZoneForLocation = (
  zones: ActiveShippingProfile["zones"],
  location: ShippingLocationComponents,
) => {
  const normPincode = (location.pincode || "").trim().toLowerCase();
  const normCity = (location.city || "").trim().toLowerCase();
  const normState = (location.state || "").trim().toLowerCase();
  const normCountry = (location.country || "").trim().toLowerCase();

  const isZoneMatch = (zone: ActiveShippingProfile["zones"][number]) => {
    const code = zone.code.trim().toLowerCase();
    const name = zone.name.trim().toLowerCase();

    switch (zone.type) {
      case ShippingZoneType.PINCODE:
        return (
          !!normPincode &&
          (code === normPincode ||
            code
              .split(",")
              .map((s) => s.trim())
              .includes(normPincode))
        );
      case ShippingZoneType.CITY:
        return !!normCity && (code === normCity || name === normCity);
      case ShippingZoneType.STATE:
        return !!normState && (code === normState || name === normState);
      case ShippingZoneType.COUNTRY:
        return !!normCountry && (code === normCountry || name === normCountry);
      default:
        return false;
    }
  };

  return (
    zones.find((z) => z.type === ShippingZoneType.PINCODE && isZoneMatch(z)) ??
    zones.find((z) => z.type === ShippingZoneType.CITY && isZoneMatch(z)) ??
    zones.find((z) => z.type === ShippingZoneType.STATE && isZoneMatch(z)) ??
    zones.find((z) => z.type === ShippingZoneType.COUNTRY && isZoneMatch(z)) ??
    null
  );
};

const matchLocationInProfiles = (
  profiles: ActiveShippingProfile[],
  location: ShippingLocationComponents,
  allowFallbackWithoutZoneMatch: boolean,
): {
  profile: ActiveShippingProfile;
  matchedZone: ActiveShippingProfile["zones"][number] | null;
} | null => {
  if (profiles.length === 0) return null;

  for (const profile of profiles) {
    if (profile.zones.length === 0) {
      return { profile, matchedZone: null };
    }
    const matchedZone = findMatchedZoneForLocation(profile.zones, location);
    if (matchedZone) {
      return { profile, matchedZone };
    }
  }

  if (allowFallbackWithoutZoneMatch) {
    return { profile: profiles[0], matchedZone: null };
  }

  return null;
};

/**
 * Finds the most suitable active shipping profile (and matching zone) for a
 * given product and address components. Follows the product's assigned
 * shipping profiles when set, or checks all active store profiles when
 * `deliverToAllLocations` is enabled.
 */
export const findSuitableShippingProfileForProduct = async (
  storeId: string,
  productId: string,
  location: ShippingLocationComponents,
  tx: TransactionClient = prisma,
) => {
  const product = await tx.product.findFirst({
    where: { id: productId, storeId },
    select: {
      id: true,
      deliverToAllLocations: true,
      shippingProfiles: {
        select: { shippingProfileId: true },
      },
    },
  });

  if (!product) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }

  const allActiveProfiles = await fetchActiveStoreProfiles(storeId, tx);
  const associatedIds = new Set(
    product.shippingProfiles.map((sp) => sp.shippingProfileId),
  );

  let candidateProfiles: ActiveShippingProfile[];
  if (product.deliverToAllLocations) {
    // Prefer associated profiles first, then default/remaining active profiles
    const associated = allActiveProfiles.filter((p) => associatedIds.has(p.id));
    const others = allActiveProfiles.filter((p) => !associatedIds.has(p.id));
    candidateProfiles = [...associated, ...others];
  } else if (associatedIds.size > 0) {
    candidateProfiles = allActiveProfiles.filter((p) =>
      associatedIds.has(p.id),
    );
  } else {
    // Products without explicit profiles fall back to store default profile(s)
    const defaults = allActiveProfiles.filter((p) => p.isDefault);
    candidateProfiles = defaults.length > 0 ? defaults : allActiveProfiles;
  }

  const match = matchLocationInProfiles(
    candidateProfiles,
    location,
    product.deliverToAllLocations,
  );

  return {
    product,
    match,
  };
};

export const checkProductDeliverability = async (
  storeId: string,
  input: CheckDeliverabilityDto,
  tx: TransactionClient = prisma,
): Promise<ProductDeliverabilityResponseDto> => {
  const { product, match } = await findSuitableShippingProfileForProduct(
    storeId,
    input.productId,
    input,
    tx,
  );

  const available = Boolean(match) || product.deliverToAllLocations;

  return {
    productId: product.id,
    available,
    deliverToAllLocations: product.deliverToAllLocations,
    matchedProfileId: match?.profile.id ?? null,
    matchedProfileName: match?.profile.name ?? null,
    matchedZoneId: match?.matchedZone?.id ?? null,
    matchedZoneName: match?.matchedZone?.name ?? null,
    matchedZoneType: match?.matchedZone?.type ?? null,
  };
};

const computeChargeFromProfileMatch = (
  match: {
    profile: ActiveShippingProfile;
    matchedZone: ActiveShippingProfile["zones"][number] | null;
  },
  subtotal: number,
): ShippingCalculationResponseDto => {
  const { profile, matchedZone } = match;

  const isRuleMatch = (rule: ActiveShippingProfile["rules"][number]) => {
    if (rule.type === ShippingRuleType.FLAT) return true;
    if (rule.type === ShippingRuleType.PRICE_BASED) {
      const min = rule.minValue ?? 0;
      return (
        subtotal >= min && (rule.maxValue === null || subtotal <= rule.maxValue)
      );
    }
    return false;
  };

  const matchingRule =
    matchedZone?.rules.find(isRuleMatch) ??
    profile.rules.find(isRuleMatch) ??
    null;

  if (matchingRule) {
    return toShippingCalculationResponseDto({
      subtotal,
      profile,
      zone: matchedZone,
      rule: matchingRule,
    });
  }

  if (profile.fallbackRate > 0) {
    return toShippingCalculationResponseDto({
      subtotal,
      shippingAmount: profile.fallbackRate,
      profile,
      zone: matchedZone,
    });
  }

  return toShippingCalculationResponseDto({
    subtotal,
    profile,
    zone: matchedZone,
  });
};

export const calculateShippingCharge = async (
  storeId: string,
  shippingAddress: ShippingAddressDto,
  subtotal: number,
  tx: TransactionClient = prisma,
  productIds?: string[],
): Promise<ShippingCalculationResponseDto> => {
  const uniqueProductIds = productIds
    ? Array.from(new Set(productIds.filter(Boolean)))
    : [];

  if (uniqueProductIds.length > 0) {
    const results = await Promise.all(
      uniqueProductIds.map((pid) =>
        findSuitableShippingProfileForProduct(
          storeId,
          pid,
          shippingAddress,
          tx,
        ),
      ),
    );

    const calculations = results
      .filter((r) => r.match !== null)
      .map((r) => computeChargeFromProfileMatch(r.match!, subtotal));

    if (calculations.length === 0) {
      return toShippingCalculationResponseDto({ subtotal });
    }

    return calculations.reduce((best, curr) =>
      curr.shippingAmount > best.shippingAmount ? curr : best,
    );
  }

  const profiles = await fetchActiveStoreProfiles(storeId, tx);
  const match = matchLocationInProfiles(profiles, shippingAddress, true);

  if (!match) {
    return toShippingCalculationResponseDto({ subtotal });
  }

  return computeChargeFromProfileMatch(match, subtotal);
};
