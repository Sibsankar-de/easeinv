"use client";

import { ReactNode } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { Banner } from "@/components/ui/banner";
import {
  WebBuilderAnswerDto,
  WebBuilderMessageDto,
  WebBuilderMessageStatus,
} from "@/types/dto/webBuilderDto";
import { EditorPanels } from "./EditorPanels";
import { MessageThread, type OlderMessages } from "./MessageThread";
import { PromptComposer } from "./PromptComposer";
import { QuestionDock } from "./QuestionDock";

export function EditorWorkspace({
  messages,
  activeMessage,
  contextLength,
  preview,
  olderMessages,
  onSend,
  onSubmitAnswers,
}: {
  messages: WebBuilderMessageDto[];
  activeMessage?: WebBuilderMessageDto;
  contextLength: number;
  preview: ReactNode;
  olderMessages: OlderMessages;
  onSend: (prompt: string) => Promise<boolean>;
  onSubmitAnswers: (
    jobId: string,
    questionnaireId: string,
    answers: WebBuilderAnswerDto[],
  ) => Promise<void>;
}) {
  const { status, jobId, questionnaire } = activeMessage ?? {};
  const isWaitingForAnswer = status === WebBuilderMessageStatus.WAITING_FOR_ANSWER;

  const renderDock = () => {
    if (isWaitingForAnswer && jobId && questionnaire) {
      return (
        <QuestionDock
          key={questionnaire.id}
          questionnaire={questionnaire}
          onSubmit={(answers) =>
            onSubmitAnswers(jobId, questionnaire.id, answers)
          }
        />
      );
    }
    return (
      <PromptComposer
        onSend={onSend}
        isBusy={!!activeMessage}
        contextLength={contextLength}
      />
    );
  };

  return (
    <div className="flex h-full flex-col">
      <h1 className="sr-only">Store editor</h1>
      <EditorPanels
        preview={preview}
        chat={
          <div className="flex h-full flex-col bg-card">
            {isWaitingForAnswer && (
              <Banner
                variant="warning"
                size="sm"
                icon={MessageCircleQuestion}
                description="Answer the questions below to continue."
                className="rounded-none border-x-0 border-t-0"
              />
            )}
            <div className="min-h-0 flex-1">
              <MessageThread
                messages={messages}
                olderMessages={olderMessages}
                onSend={onSend}
              />
            </div>
            <div className="mx-auto w-full max-w-3xl px-4 pb-4 md:px-6">
              {renderDock()}
            </div>
          </div>
        }
      />
    </div>
  );
}
