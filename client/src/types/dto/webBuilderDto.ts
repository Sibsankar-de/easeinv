export type WebBuilderMessageStatus =
  | "PENDING"
  | "RUNNING"
  | "WAITING_FOR_ANSWER"
  | "COMPLETED"
  | "FAILED";

export type WebBuilderTaskDto = {
  id: string;
  name: string;
  state: "pending" | "running" | "completed" | "failed";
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
  role: "USER" | "AGENT";
  content: string;
  status: WebBuilderMessageStatus;
  jobId: string | null;
  jobType: "WEB_BUILDER_STORE_INIT" | "WEB_BUILDER_STORE_DEVELOP" | null;
  stage: string | null;
  tasks: WebBuilderTaskDto[];
  totalTokens: number;
  questionnaire: WebBuilderQuestionnaireDto | null;
  createdAt: string;
  updatedAt: string;
};

export type WebBuilderMessagesEvent = {
  storeId: string;
  isInitialized: boolean;
  contextLength: number;
  messages: WebBuilderMessageDto[];
};
