import {
  WebBuilderMessageDto,
  WebBuilderMessageRole,
} from "@/types/dto/webBuilderDto";

/** What the user asked for, with the run that handles it. */
export type StoreRequest = {
  id: string;
  prompt: WebBuilderMessageDto;
  run: WebBuilderMessageDto;
};

/** A run whose prompt was cut off by the history limit is left out. */
export const toRequests = (messages: WebBuilderMessageDto[]): StoreRequest[] =>
  messages.flatMap((run, index) => {
    const prompt = messages[index - 1];
    if (
      run.role !== WebBuilderMessageRole.AGENT ||
      prompt?.role !== WebBuilderMessageRole.USER
    ) {
      return [];
    }
    return [{ id: prompt.id, prompt, run }];
  });
