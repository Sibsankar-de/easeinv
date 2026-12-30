import z from "zod";
import { DeploymentEventType } from "../enums/deployment.enum";

export const deploymentEventSchema = z.discriminatedUnion("event_type", [
  z.object({
    event_type: z.literal(DeploymentEventType.PREVIEW_RUNNING_EVENT),
    job_id: z.uuid(),
    url: z.url(),
  }),
  z.object({
    event_type: z.literal(DeploymentEventType.PREVIEW_FAILED_EVENT),
    job_id: z.uuid(),
    error: z.string(),
  }),
  z.object({
    event_type: z.literal(DeploymentEventType.PREVIEW_SYNC_EVENT),
    running_store_keys: z.array(z.string()),
  }),
]);

export type DeploymentEvent = z.infer<typeof deploymentEventSchema>;
