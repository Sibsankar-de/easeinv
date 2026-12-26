"use client";

import {
  WebBuilderAnswerDto,
  WebBuilderMessageDto,
} from "@/types/dto/webBuilderDto";
import { EditorPanels } from "./EditorPanels";
import { MessageThread, type OlderMessages } from "./MessageThread";
import { PromptComposer } from "./PromptComposer";
import { QuestionDock } from "./QuestionDock";
import { StorePreview } from "./StorePreview";

export function EditorWorkspace({
  messages,
  activeMessage,
  olderMessages,
  onSend,
  onSubmitAnswers,
}: {
  messages: WebBuilderMessageDto[];
  activeMessage?: WebBuilderMessageDto;
  olderMessages: OlderMessages;
  onSend: (prompt: string) => Promise<boolean>;
  onSubmitAnswers: (
    jobId: string,
    questionnaireId: string,
    answers: WebBuilderAnswerDto[],
  ) => Promise<void>;
}) {
  const renderDock = () => {
    const { status, jobId, questionnaire } = activeMessage ?? {};
    if (status === "WAITING_FOR_ANSWER" && jobId && questionnaire) {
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
    return <PromptComposer onSend={onSend} isBusy={!!activeMessage} />;
  };

  return (
    <div className="flex h-full flex-col">
      <h1 className="sr-only">Store editor</h1>
      <EditorPanels
        preview={<StorePreview />}
        chat={
          <div className="flex h-full flex-col bg-card">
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
