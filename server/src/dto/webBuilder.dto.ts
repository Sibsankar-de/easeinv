import {
  JobStatus,
  JobType,
  Prisma,
  WebBuilderMessageRole,
  WebStore,
  WebStorePreviewStatus,
} from "@prisma/client";
import { webBuilderTasksConverter } from "../converters/webBuilder.converter";
import { WebBuilderTaskState } from "../enums/webBuilder.enum";

export interface WebBuilderTask {
  id: string;
  name: string;
  state: WebBuilderTaskState;
}

export interface WebBuilderQuestion {
  id: string;
  question: string;
  options: string[];
  allowCustom: boolean;
}

export interface WebBuilderAnswer {
  questionId: string;
  answer: string;
}

export const webBuilderMessageSelect = {
  id: true,
  role: true,
  content: true,
  tasks: true,
  totalTokens: true,
  createdAt: true,
  updatedAt: true,
  job: {
    select: {
      id: true,
      type: true,
      status: true,
      stage: true,
      updatedAt: true,
      questionnaire: {
        select: { id: true, questions: true, expiresAt: true, answers: true },
      },
    },
  },
} satisfies Prisma.WebBuilderMessageSelect;

export type WebBuilderMessageWithJob = Prisma.WebBuilderMessageGetPayload<{
  select: typeof webBuilderMessageSelect;
}>;

export interface WebBuilderMessageDto {
  id: string;
  role: WebBuilderMessageRole;
  content: string;
  status: JobStatus;
  jobId: string | null;
  jobType: JobType | null;
  stage: string | null;
  tasks: WebBuilderTask[];
  totalTokens: number;
  questionnaire: {
    id: string;
    questions: WebBuilderQuestion[];
    expiresAt: Date | null;
    answers: WebBuilderAnswer[] | null;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebBuilderMessagePageDto {
  messages: WebBuilderMessageDto[];
  /** Pass as `cursor` to get the page before this one; null on the oldest page. */
  nextCursor: string | null;
}

export interface WebStorePreviewDto {
  status: WebStorePreviewStatus;
  url: string | null;
  updatedAt: Date;
}

export interface WebBuilderStateDto extends WebBuilderMessagePageDto {
  isInitialized: boolean;
  contextLength: number;
  /** Null until the online store is set up. */
  preview: WebStorePreviewDto | null;
}

export interface WebBuilderJobDto {
  jobId: string;
  status: JobStatus;
  messages: WebBuilderMessageDto[];
}

export const toWebStorePreviewDto = (
  webStore: Pick<WebStore, "previewStatus" | "previewUrl" | "updatedAt">,
): WebStorePreviewDto => ({
  status: webStore.previewStatus,
  url: webStore.previewUrl,
  updatedAt: webStore.updatedAt,
});

export const toWebBuilderMessageDto = ({
  job,
  ...message
}: WebBuilderMessageWithJob): WebBuilderMessageDto => ({
  id: message.id,
  role: message.role,
  content: message.content,
  status: job?.status ?? JobStatus.COMPLETED,
  jobId: job?.id ?? null,
  jobType: job?.type ?? null,
  stage: job?.stage ?? null,
  tasks: webBuilderTasksConverter(message.tasks),
  totalTokens: message.totalTokens,
  questionnaire: job?.questionnaire
    ? {
        id: job.questionnaire.id,
        questions: job.questionnaire
          .questions as unknown as WebBuilderQuestion[],
        expiresAt: job.questionnaire.expiresAt,
        answers: job.questionnaire.answers as unknown as
          | WebBuilderAnswer[]
          | null,
      }
    : null,
  createdAt: message.createdAt,
  updatedAt: job?.updatedAt ?? message.updatedAt,
});
