import { prisma } from "../src/lib/prisma";
import { generateUniqueProductSlug } from "../src/services/inventory.service";
import { createModuleLogger } from "../src/utils/logger";

const log = createModuleLogger(import.meta.url);

const backfillProductSlugs = async () => {
  const products = await prisma.product.findMany({
    where: {
      OR: [{ slug: null }, { slug: "" }],
    },
    select: {
      id: true,
      storeId: true,
      name: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  if (products.length === 0) {
    log.info("No products missing a slug.");
    return;
  }

  log.info(`Found ${products.length} product(s) missing a slug. Backfilling...`);

  let updatedCount = 0;

  for (const product of products) {
    const slug = await generateUniqueProductSlug(
      product.storeId,
      product.name,
      product.id,
    );

    await prisma.product.update({
      where: { id: product.id },
      data: { slug },
    });

    updatedCount += 1;
  }

  log.info(`Backfilled slugs for ${updatedCount} product(s).`);
};

backfillProductSlugs()
  .catch((error) => {
    log.error(`Failed to backfill product slugs: ${error}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
