import { randomUUID } from "crypto";
import { Prisma, WebStore, WebStorePreviewStatus } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import {
  toWebStorePreviewDto,
  WebStorePreviewDto,
} from "../dto/webBuilder.dto";
import {
  DeploymentEventType,
  DeploymentJobType,
} from "../enums/deployment.enum";
import { SocketEvent } from "../enums/socket.enum";
import { prisma } from "../lib/prisma";
import { DeploymentEvent } from "../schemas/deployment.schema";
import { ApiError } from "../utils/apiErrorHandler";
import { createModuleLogger } from "../utils/logger";
import { publishPreviewJob } from "./deploymentPublisher.service";
import { emitToWebBuilderUsers } from "./webBuilder.service";

const log = createModuleLogger(import.meta.url);

const emitPreview = (webStore: WebStore): Promise<void> =>
  emitToWebBuilderUsers(webStore.storeId, SocketEvent.WEB_BUILDER_PREVIEW, {
    storeId: webStore.storeId,
    preview: toWebStorePreviewDto(webStore),
  });

const updatePreviews = async (
  where: Prisma.WebStoreWhereInput,
  previewStatus: WebStorePreviewStatus,
  previewUrl: string | null = null,
): Promise<void> => {
  const webStores = await prisma.webStore.updateManyAndReturn({
    where,
    data: { previewStatus, previewUrl },
  });
  await Promise.all(webStores.map(emitPreview));
};

/** Queues a rebuild of the store preview. Never throws, as the finished web builder job stays valid. */
export const startWebStorePreview = async (storeId: string): Promise<void> => {
  const jobId = randomUUID();
  try {
    const webStore = await prisma.webStore.update({
      where: { storeId },
      data: {
        previewJobId: jobId,
        previewStatus: WebStorePreviewStatus.STARTING,
        previewUrl: null,
      },
    });
    await emitPreview(webStore);
    await publishPreviewJob(
      DeploymentJobType.WEB_STORE_PREVIEW,
      jobId,
      storeId,
      webStore.storeKey,
    );
  } catch (error) {
    log.error(`[Web Store Preview] Failed to queue job ${jobId}: ${error}`);
    await updatePreviews({ previewJobId: jobId }, WebStorePreviewStatus.FAILED);
  }
};

const getInitializedWebStore = async (storeId: string): Promise<WebStore> => {
  const webStore = await prisma.webStore.findFirst({
    where: { storeId, initializedAt: { not: null } },
  });
  if (!webStore) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      "Please set up your online store first.",
    );
  }
  return webStore;
};

const ACTIVE_PREVIEW_STATUSES: WebStorePreviewStatus[] = [
  WebStorePreviewStatus.STARTING,
  WebStorePreviewStatus.RUNNING,
];

export const showWebStorePreview = async (
  storeId: string,
): Promise<WebStorePreviewDto> => {
  const webStore = await getInitializedWebStore(storeId);
  if (ACTIVE_PREVIEW_STATUSES.includes(webStore.previewStatus)) {
    return toWebStorePreviewDto(webStore);
  }
  await startWebStorePreview(storeId);
  return toWebStorePreviewDto(await getInitializedWebStore(storeId));
};

export const stopWebStorePreview = async (
  storeId: string,
): Promise<WebStorePreviewDto> => {
  const { storeKey } = await getInitializedWebStore(storeId);
  const jobId = randomUUID();
  try {
    await publishPreviewJob(
      DeploymentJobType.WEB_STORE_PREVIEW_STOP,
      jobId,
      storeId,
      storeKey,
    );
  } catch (error) {
    log.error(`[Web Store Preview] Failed to queue job ${jobId}: ${error}`);
    throw new ApiError(
      StatusCodes.SERVICE_UNAVAILABLE,
      "The preview could not be stopped. Please try again.",
    );
  }

  // Replacing the job ID makes a late result of the stopped preview be ignored.
  const webStore = await prisma.webStore.update({
    where: { storeId },
    data: {
      previewJobId: jobId,
      previewStatus: WebStorePreviewStatus.STOPPED,
      previewUrl: null,
    },
  });
  await emitPreview(webStore);
  return toWebStorePreviewDto(webStore);
};

export const handleDeploymentEvent = async (
  event: DeploymentEvent,
): Promise<void> => {
  switch (event.event_type) {
    case DeploymentEventType.PREVIEW_RUNNING_EVENT:
      return updatePreviews(
        { previewJobId: event.job_id },
        WebStorePreviewStatus.RUNNING,
        event.url,
      );
    case DeploymentEventType.PREVIEW_FAILED_EVENT:
      log.error(
        `[Web Store Preview] Job ${event.job_id} failed: ${event.error}`,
      );
      return updatePreviews(
        { previewJobId: event.job_id },
        WebStorePreviewStatus.FAILED,
      );
    case DeploymentEventType.PREVIEW_SYNC_EVENT:
      return updatePreviews(
        {
          previewStatus: WebStorePreviewStatus.RUNNING,
          storeKey: { notIn: event.running_store_keys },
        },
        WebStorePreviewStatus.STOPPED,
      );
  }
};
