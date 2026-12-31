export enum WebBuilderEventType {
  TASK_EVENT = "task_event",
  ACTION_EVENT = "action_event",
  MESSAGE_EVENT = "message_event",
  QUESTIONNAIRE_EVENT = "questionnaire_event",
  USAGE_EVENT = "usage_event",
  END_EVENT = "end_event",
  ERROR_EVENT = "error_event",
}

export enum WebBuilderUserEventType {
  QUESTION_ANSWER = "question_answer",
}

export enum WebBuilderTaskState {
  PENDING = "pending",
  RUNNING = "running",
  COMPLETED = "completed",
  FAILED = "failed",
}

export enum WebBuilderStage {
  TASKS = "tasks",
}
