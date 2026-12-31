import z from "zod";
import {
  WebBuilderEventType,
  WebBuilderTaskState,
} from "../enums/webBuilder.enum";

const MAX_PROMPT_LENGTH = 5000;

export const initWebStoreSchema = z.object({
  requirements: z
    .string("Requirements are required")
    .trim()
    .min(10, "Please describe your store in a little more detail")
    .max(MAX_PROMPT_LENGTH, "Requirements are too long"),
});

export const submitWebBuilderMessageSchema = z.object({
  message: z
    .string("Message is required")
    .trim()
    .min(1, "Message is required")
    .max(MAX_PROMPT_LENGTH, "Message is too long"),
});

export const webBuilderMessagesQuerySchema = z.object({
  cursor: z.uuid("Invalid cursor"),
});

export const submitWebBuilderAnswersSchema = z.object({
  questionnaireId: z.string().min(1, "Questionnaire ID is required"),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1, "Question ID is required"),
        answer: z
          .string()
          .trim()
          .min(1, "Please answer every question")
          .max(1000, "Answer is too long"),
      }),
    )
    .min(1, "Please answer every question"),
});

export const webBuilderTasksSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    state: z.enum(WebBuilderTaskState),
  }),
);

const eventBase = { job_id: z.uuid() };

export const webBuilderEventSchema = z.discriminatedUnion("event_type", [
  z.object({
    ...eventBase,
    event_type: z.literal(WebBuilderEventType.TASK_EVENT),
    task_list: webBuilderTasksSchema,
  }),
  z.object({
    ...eventBase,
    event_type: z.literal(WebBuilderEventType.ACTION_EVENT),
    stage: z.string(),
  }),
  z.object({
    ...eventBase,
    event_type: z.literal(WebBuilderEventType.MESSAGE_EVENT),
    stage: z.string(),
    message: z.string(),
  }),
  z.object({
    ...eventBase,
    event_type: z.literal(WebBuilderEventType.QUESTIONNAIRE_EVENT),
    questionnaire_id: z.string(),
    questions: z.array(
      z.object({
        question_id: z.string(),
        question: z.string(),
        options: z.array(z.string()),
        allow_custom: z.boolean(),
      }),
    ),
    timeout_seconds: z.number(),
    timestamp: z.coerce.date(),
  }),
  z.object({
    ...eventBase,
    event_type: z.literal(WebBuilderEventType.USAGE_EVENT),
    input_tokens: z.int().nonnegative(),
    output_tokens: z.int().nonnegative(),
    total_tokens: z.int().nonnegative(),
  }),
  z.object({
    ...eventBase,
    event_type: z.literal(WebBuilderEventType.END_EVENT),
    status: z.enum(WebBuilderTaskState),
    message: z.string(),
  }),
  z.object({
    ...eventBase,
    event_type: z.literal(WebBuilderEventType.ERROR_EVENT),
    error: z.string(),
  }),
]);

export type SubmitWebBuilderAnswersDTO = z.infer<
  typeof submitWebBuilderAnswersSchema
>;
export type WebBuilderEvent = z.infer<typeof webBuilderEventSchema>;
