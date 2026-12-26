"use client";

import { MessageCircleQuestion } from "lucide-react";
import {
  Attachment,
  AttachmentContent,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@/components/ui/attachment";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { WebBuilderQuestionnaireDto } from "@/types/dto/webBuilderDto";
import type { StoreRequest } from "../shared/requests";

/** Answers attached to the request as context, readable in a popover. */
function AnswersAttachment({
  questionnaire: { questions, answers },
}: {
  questionnaire: WebBuilderQuestionnaireDto;
}) {
  const count = questions.length;
  const label = `${count} ${count === 1 ? "answer" : "answers"}`;

  return (
    <Popover>
      <Attachment size="xs" className="min-w-0">
        <AttachmentMedia>
          <MessageCircleQuestion />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>{label}</AttachmentTitle>
        </AttachmentContent>
        <PopoverTrigger
          render={<AttachmentTrigger aria-label={`Show ${label}`} />}
        />
      </Attachment>
      <PopoverContent align="end" className="max-h-80 w-80 overflow-y-auto p-4">
        <dl className="space-y-3">
          {questions.map(({ id, question }) => (
            <div key={id} className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">{question}</dt>
              <dd className="wrap-break-word whitespace-pre-wrap">
                {answers?.find(({ questionId }) => questionId === id)?.answer}
              </dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}

export function UserMessage({
  request: { prompt, run },
}: {
  request: StoreRequest;
}) {
  return (
    <Message align="end">
      <MessageContent>
        <Bubble
          variant="tinted"
          align="end"
          className="*:data-[slot=bubble-content]:bg-primary/10"
        >
          <BubbleContent className="whitespace-pre-wrap">
            {prompt.content}
          </BubbleContent>
        </Bubble>
        {run.questionnaire?.answers && (
          <AnswersAttachment questionnaire={run.questionnaire} />
        )}
      </MessageContent>
    </Message>
  );
}
