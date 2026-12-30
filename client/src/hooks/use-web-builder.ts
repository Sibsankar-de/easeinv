"use client";

import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSocket } from "@/contexts/SocketContext";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  fetchOlderWebBuilderMessagesThunk,
  fetchWebBuilderThunk,
  initWebStoreThunk,
  receiveWebBuilderMessages,
  receiveWebStorePreview,
  selectWebBuilderState,
  sendWebBuilderMessageThunk,
  showWebStorePreviewThunk,
  stopWebStorePreviewThunk,
  submitWebBuilderAnswersThunk,
} from "@/store/features/webBuilderSlice";
import { AppDispatch } from "@/store/store";
import {
  WebBuilderAnswerDto,
  WebBuilderMessagesEvent,
  WebBuilderMessageStatus,
  WebStorePreviewEvent,
} from "@/types/dto/webBuilderDto";
import { SocketEvent } from "@/types/socketEvent";

const ACTIVE_STATUSES: WebBuilderMessageStatus[] = [
  WebBuilderMessageStatus.PENDING,
  WebBuilderMessageStatus.RUNNING,
  WebBuilderMessageStatus.WAITING_FOR_ANSWER,
];

export const useWebBuilder = () => {
  const { storeId } = useStoreNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const { socket, isConnected } = useSocket();
  const state = useSelector(selectWebBuilderState);
  const {
    isInitialized,
    contextLength,
    preview,
    messages,
    nextCursor,
    olderStatus,
  } = state;

  const refresh = useCallback(
    () => dispatch(fetchWebBuilderThunk(storeId)),
    [dispatch, storeId],
  );

  // Re-runs on reconnect to pick up whatever was missed while offline.
  useEffect(() => {
    refresh();
  }, [refresh, isConnected]);

  useEffect(() => {
    if (!socket) return;
    const handleMessages = (event: WebBuilderMessagesEvent) => {
      dispatch(receiveWebBuilderMessages(event));
    };
    const handlePreview = (event: WebStorePreviewEvent) => {
      dispatch(receiveWebStorePreview(event));
    };
    socket.on(SocketEvent.WEB_BUILDER_MESSAGES, handleMessages);
    socket.on(SocketEvent.WEB_BUILDER_PREVIEW, handlePreview);
    return () => {
      socket.off(SocketEvent.WEB_BUILDER_MESSAGES, handleMessages);
      socket.off(SocketEvent.WEB_BUILDER_PREVIEW, handlePreview);
    };
  }, [socket, dispatch]);

  const loadOlder = useCallback(() => {
    if (!nextCursor) return;
    dispatch(fetchOlderWebBuilderMessagesThunk({ storeId, cursor: nextCursor }));
  }, [dispatch, storeId, nextCursor]);

  const sendPrompt = async (prompt: string): Promise<boolean> => {
    const thunk = isInitialized ? sendWebBuilderMessageThunk : initWebStoreThunk;
    const result = await dispatch(thunk({ storeId, prompt }));
    const isSent = thunk.fulfilled.match(result);
    if (!isSent) refresh();
    return isSent;
  };

  const submitAnswers = async (
    jobId: string,
    questionnaireId: string,
    answers: WebBuilderAnswerDto[],
  ): Promise<void> => {
    const result = await dispatch(
      submitWebBuilderAnswersThunk({ storeId, jobId, questionnaireId, answers }),
    );
    if (submitWebBuilderAnswersThunk.rejected.match(result)) refresh();
  };

  const showPreview = async (): Promise<void> => {
    await dispatch(showWebStorePreviewThunk(storeId));
  };

  const stopPreview = async (): Promise<void> => {
    await dispatch(stopWebStorePreviewThunk(storeId));
  };

  const status = state.storeId === storeId ? state.status : "loading";

  return {
    status,
    /** Nothing was requested yet, so the store still has to be set up. */
    isNew: status === "success" && !isInitialized && messages.length === 0,
    contextLength,
    /** Null until the store is set up, as there is nothing to show before. */
    preview: isInitialized ? preview : null,
    messages,
    activeMessage: messages.find((m) => ACTIVE_STATUSES.includes(m.status)),
    olderMessages: { hasMore: !!nextCursor, status: olderStatus, load: loadOlder },
    refresh,
    sendPrompt,
    submitAnswers,
    showPreview,
    stopPreview,
  };
};
