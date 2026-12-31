import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import api from "@/configs/axios-config";
import {
  WebBuilderAnswerDto,
  WebBuilderMessageDto,
  WebBuilderMessagesEvent,
  WebStorePreviewDto,
  WebStorePreviewEvent,
} from "@/types/dto/webBuilderDto";
import { RootState } from "../store";
import { createApiThunk } from "../utils";

export const fetchWebBuilderThunk = createApiThunk(
  "webBuilder/fetch",
  async (storeId: string) => api.get(`/web-builder/${storeId}`),
);

export const fetchOlderWebBuilderMessagesThunk = createApiThunk(
  "webBuilder/fetchOlder",
  async ({ storeId, cursor }: { storeId: string; cursor: string }) =>
    api.get(`/web-builder/${storeId}/messages`, { params: { cursor } }),
);

export const initWebStoreThunk = createApiThunk(
  "webBuilder/init",
  async (payload: { storeId: string; prompt: string }) =>
    api.post(`/web-builder/${payload.storeId}/init`, {
      requirements: payload.prompt,
    }),
);

export const sendWebBuilderMessageThunk = createApiThunk(
  "webBuilder/sendMessage",
  async (payload: { storeId: string; prompt: string }) =>
    api.post(`/web-builder/${payload.storeId}/messages`, {
      message: payload.prompt,
    }),
);

export const submitWebBuilderAnswersThunk = createApiThunk(
  "webBuilder/submitAnswers",
  async (payload: {
    storeId: string;
    jobId: string;
    questionnaireId: string;
    answers: WebBuilderAnswerDto[];
  }) =>
    api.post(`/web-builder/${payload.storeId}/jobs/${payload.jobId}/answers`, {
      questionnaireId: payload.questionnaireId,
      answers: payload.answers,
    }),
);

export const showWebStorePreviewThunk = createApiThunk(
  "webBuilder/showPreview",
  async (storeId: string) => api.post(`/web-builder/${storeId}/preview`),
);

export const stopWebStorePreviewThunk = createApiThunk(
  "webBuilder/stopPreview",
  async (storeId: string) => api.delete(`/web-builder/${storeId}/preview`),
);

const initialState = {
  storeId: null as string | null,
  isInitialized: false,
  /** Tokens used by the whole chat. Only grows, so the highest value is the newest. */
  contextLength: 0,
  messages: [] as WebBuilderMessageDto[],
  preview: null as WebStorePreviewDto | null,
  /** Where the next older page starts; null when everything is loaded. */
  nextCursor: null as string | null,
  olderStatus: "idle" as "idle" | "loading" | "failed",
  status: "idle" as "idle" | "loading" | "success" | "failed",
};

/** Socket events and API responses can arrive out of order, so the newest copy wins. */
const mergeMessages = (
  current: WebBuilderMessageDto[],
  incoming: WebBuilderMessageDto[],
): WebBuilderMessageDto[] => {
  const byId = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => {
    const existing = byId.get(message.id);
    if (!existing || existing.updatedAt <= message.updatedAt) {
      byId.set(message.id, message);
    }
  });
  return [...byId.values()].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
};

const getNewestPreview = (
  current: WebStorePreviewDto | null,
  incoming: WebStorePreviewDto | null,
): WebStorePreviewDto | null =>
  current && (!incoming || incoming.updatedAt < current.updatedAt)
    ? current
    : incoming;

/** More than a page arrived while offline, so the messages in between are missing. */
const isDisconnected = (
  current: WebBuilderMessageDto[],
  latest: WebBuilderMessageDto[],
): boolean => {
  const ids = new Set(current.map((message) => message.id));
  return latest.length > 0 && !latest.some((message) => ids.has(message.id));
};

const webBuilderSlice = createSlice({
  name: "webBuilder",
  initialState,
  reducers: {
    receiveWebBuilderMessages: (
      state,
      action: PayloadAction<WebBuilderMessagesEvent>,
    ) => {
      if (action.payload.storeId !== state.storeId) return;
      state.isInitialized ||= action.payload.isInitialized;
      state.contextLength = Math.max(
        state.contextLength,
        action.payload.contextLength,
      );
      state.messages = mergeMessages(state.messages, action.payload.messages);
    },
    receiveWebStorePreview: (
      state,
      action: PayloadAction<WebStorePreviewEvent>,
    ) => {
      if (action.payload.storeId !== state.storeId) return;
      state.preview = getNewestPreview(state.preview, action.payload.preview);
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchWebBuilderThunk.pending, (state, action) => {
        if (state.storeId === action.meta.arg) return;
        return { ...initialState, storeId: action.meta.arg, status: "loading" };
      })
      .addCase(fetchWebBuilderThunk.fulfilled, (state, action) => {
        if (state.storeId !== action.meta.arg) return;
        const { isInitialized, contextLength, preview, messages, nextCursor } =
          action.payload;
        const isFirstLoad = state.status !== "success";
        const hasGap = !isFirstLoad && isDisconnected(state.messages, messages);

        state.status = "success";
        state.isInitialized ||= isInitialized;
        state.contextLength = Math.max(state.contextLength, contextLength);
        state.preview = getNewestPreview(state.preview, preview);
        state.messages = mergeMessages(hasGap ? [] : state.messages, messages);
        // A refresh keeps the older pages that are already loaded.
        if (isFirstLoad || hasGap) {
          state.nextCursor = nextCursor;
          state.olderStatus = "idle";
        }
      })
      .addCase(fetchWebBuilderThunk.rejected, (state, action) => {
        if (state.storeId !== action.meta.arg) return;
        // A failed background refresh keeps the conversation on screen.
        if (state.status !== "success") state.status = "failed";
      })
      .addCase(fetchOlderWebBuilderMessagesThunk.pending, (state) => {
        state.olderStatus = "loading";
      })
      .addCase(fetchOlderWebBuilderMessagesThunk.fulfilled, (state, action) => {
        if (state.nextCursor !== action.meta.arg.cursor) return;
        state.olderStatus = "idle";
        state.nextCursor = action.payload.nextCursor;
        state.messages = mergeMessages(state.messages, action.payload.messages);
      })
      .addCase(fetchOlderWebBuilderMessagesThunk.rejected, (state, action) => {
        if (state.nextCursor !== action.meta.arg.cursor) return;
        state.olderStatus = "failed";
      })
      .addMatcher(
        (action) =>
          initWebStoreThunk.fulfilled.match(action) ||
          sendWebBuilderMessageThunk.fulfilled.match(action) ||
          submitWebBuilderAnswersThunk.fulfilled.match(action),
        (state, action) => {
          if (state.storeId !== action.meta.arg.storeId) return;
          state.messages = mergeMessages(
            state.messages,
            action.payload.messages,
          );
        },
      )
      .addMatcher(
        (action) =>
          showWebStorePreviewThunk.fulfilled.match(action) ||
          stopWebStorePreviewThunk.fulfilled.match(action),
        (state, action) => {
          if (state.storeId !== action.meta.arg) return;
          state.preview = getNewestPreview(state.preview, action.payload);
        },
      );
  },
});

export const selectWebBuilderState = (state: RootState) => state.webBuilder;
export const { receiveWebBuilderMessages, receiveWebStorePreview } =
  webBuilderSlice.actions;
export default webBuilderSlice.reducer;
