export enum WebBuilderMessageStatus {
  PENDING = "PENDING",
  RUNNING = "RUNNING",
  WAITING_FOR_ANSWER = "WAITING_FOR_ANSWER",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

export enum WebBuilderMessageRole {
  USER = "USER",
  AGENT = "AGENT",
}

export enum WebBuilderJobType {
  WEB_BUILDER_STORE_INIT = "WEB_BUILDER_STORE_INIT",
  WEB_BUILDER_STORE_DEVELOP = "WEB_BUILDER_STORE_DEVELOP",
}

export enum WebBuilderTaskState {
  PENDING = "pending",
  RUNNING = "running",
  COMPLETED = "completed",
  FAILED = "failed",
}

export enum WebStorePreviewStatus {
  STOPPED = "STOPPED",
  STARTING = "STARTING",
  RUNNING = "RUNNING",
  FAILED = "FAILED",
}

export type WebBuilderTaskDto = {
  id: string;
  name: string;
  state: WebBuilderTaskState;
};

export type WebBuilderQuestionDto = {
  id: string;
  question: string;
  options: string[];
  allowCustom: boolean;
};

export type WebBuilderAnswerDto = {
  questionId: string;
  answer: string;
};

export type WebBuilderQuestionnaireDto = {
  id: string;
  questions: WebBuilderQuestionDto[];
  answers: WebBuilderAnswerDto[] | null;
};

export type WebBuilderMessageDto = {
  id: string;
  role: WebBuilderMessageRole;
  content: string;
  status: WebBuilderMessageStatus;
  jobId: string | null;
  jobType: WebBuilderJobType | null;
  stage: string | null;
  tasks: WebBuilderTaskDto[];
  totalTokens: number;
  questionnaire: WebBuilderQuestionnaireDto | null;
  createdAt: string;
  updatedAt: string;
};

export type WebStorePreviewDto = {
  status: WebStorePreviewStatus;
  url: string | null;
  updatedAt: string;
};

export type WebStorePreviewEvent = {
  storeId: string;
  preview: WebStorePreviewDto;
};

export type WebBuilderMessagesEvent = {
  storeId: string;
  isInitialized: boolean;
  contextLength: number;
  messages: WebBuilderMessageDto[];
};
