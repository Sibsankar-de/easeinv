import {
  WebBuilderJobType,
  WebBuilderMessage,
  WebBuilderMessageRole,
  WebBuilderMessageStatus,
  WebStore,
  WebStorePreviewStatus,
} from "@prisma/client";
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

export interface WebBuilderMessageDto {
  id: string;
  role: WebBuilderMessageRole;
  content: string;
  status: WebBuilderMessageStatus;
  jobId: string | null;
  jobType: WebBuilderJobType | null;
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
  status: WebBuilderMessageStatus;
  messages: WebBuilderMessageDto[];
}

export const toWebStorePreviewDto = (
  webStore: Pick<WebStore, "previewStatus" | "previewUrl" | "updatedAt">,
): WebStorePreviewDto => ({
  status: webStore.previewStatus,
  url: webStore.previewUrl,
  updatedAt: webStore.updatedAt,
});

export const toWebBuilderMessageDto = (
  message: WebBuilderMessage,
): WebBuilderMessageDto => ({
  id: message.id,
  role: message.role,
  content: message.content,
  status: message.status,
  jobId: message.jobId,
  jobType: message.jobType,
  stage: message.stage,
  tasks: message.tasks as unknown as WebBuilderTask[],
  totalTokens: message.totalTokens,
  questionnaire: message.questionnaireId
    ? {
        id: message.questionnaireId,
        questions: message.questions as unknown as WebBuilderQuestion[],
        expiresAt: message.questionsExpiresAt,
        answers: message.answers as unknown as WebBuilderAnswer[] | null,
      }
    : null,
  createdAt: message.createdAt,
  updatedAt: message.updatedAt,
});
