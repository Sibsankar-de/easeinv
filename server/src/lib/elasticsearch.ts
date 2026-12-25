import { Client } from "@elastic/elasticsearch";
import { env } from "../configs/env";
import { createModuleLogger } from "../utils/logger";
import { withRetry } from "../utils/retry";

const log = createModuleLogger(import.meta.url);

let client: Client | null = null;

export function getElasticsearchClient(): Client {
  if (!client) {
    client = new Client({ node: env.ELASTICSEARCH_URL });
  }
  return client;
}

export async function connectElasticsearch(
  retries = 10,
  delay = 2000,
): Promise<void> {
  const es = getElasticsearchClient();

  await withRetry(
    async () => {
      await es.ping();
      log.info("Successfully connected to Elasticsearch");
      await ensureIndices();
    },
    {
      retries,
      delay,
      onAttempt: (attempt, total) => {
        log.info(
          `Connecting to Elasticsearch at ${env.ELASTICSEARCH_URL} (attempt ${attempt}/${total})...`,
        );
      },
      onError: (err, attempt, total) => {
        log.error(
          `Failed to connect to Elasticsearch (attempt ${attempt}/${total}): ${err}`,
        );
      },
    },
  );
}

async function ensureIndices(): Promise<void> {
  const es = getElasticsearchClient();

  const productIndexExists = await es.indices.exists({
    index: env.ELASTICSEARCH_PRODUCTS_INDEX,
  });

  if (!productIndexExists) {
    await es.indices.create({
      index: env.ELASTICSEARCH_PRODUCTS_INDEX,
      mappings: {
        properties: {
          id: { type: "keyword" },
          storeId: { type: "keyword" },
          name: { type: "text", analyzer: "standard" },
          sku: { type: "keyword" },
          gtin: { type: "keyword" },
          description: { type: "text", analyzer: "standard" },
        },
      },
    });
    log.info(`Index created: ${env.ELASTICSEARCH_PRODUCTS_INDEX}`);
  }

  const customerIndexExists = await es.indices.exists({
    index: env.ELASTICSEARCH_CUSTOMERS_INDEX,
  });

  if (!customerIndexExists) {
    await es.indices.create({
      index: env.ELASTICSEARCH_CUSTOMERS_INDEX,
      mappings: {
        properties: {
          id: { type: "keyword" },
          storeId: { type: "keyword" },
          name: { type: "text", analyzer: "standard" },
          phoneNumber: { type: "keyword" },
          email: { type: "keyword" },
          address: { type: "text", analyzer: "standard" },
        },
      },
    });
    log.info(`Index created: ${env.ELASTICSEARCH_CUSTOMERS_INDEX}`);
  }
}
