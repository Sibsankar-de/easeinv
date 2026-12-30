"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { useWebBuilder } from "@/hooks/use-web-builder";
import { EditorWorkspace } from "./editor/EditorWorkspace";
import { LoadState } from "./shared/LoadState";

export function StoreEditorView() {
  const {
    status,
    isNew,
    messages,
    activeMessage,
    contextLength,
    olderMessages,
    refresh,
    sendPrompt,
    submitAnswers,
  } = useWebBuilder();
  const { basePath } = useStoreNavigation();
  const router = useRouter();

  useEffect(() => {
    if (isNew) router.replace(`${basePath}/online-store`);
  }, [isNew, router, basePath]);

  if (status !== "success" || isNew) {
    return <LoadState hasFailed={status === "failed"} onRetry={refresh} />;
  }
  return (
    <EditorWorkspace
      messages={messages}
      activeMessage={activeMessage}
      contextLength={contextLength}
      olderMessages={olderMessages}
      onSend={sendPrompt}
      onSubmitAnswers={submitAnswers}
    />
  );
}
