"use client";

import { FormEvent, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/components/ui/questionnaire";
import { Spinner } from "@/components/ui/spinner";
import {
  WebBuilderAnswerDto,
  WebBuilderQuestionnaireDto,
} from "@/types/dto/webBuilderDto";

const MAX_ANSWER_LENGTH = 1000;
const RECOMMENDED_INDEX = 0;

/** Takes the place of the message box while a run waits for answers. */
export function QuestionDock({
  questionnaire: { questions },
  onSubmit,
}: {
  questionnaire: WebBuilderQuestionnaireDto;
  onSubmit: (answers: WebBuilderAnswerDto[]) => Promise<void>;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    const formData = new FormData(event.currentTarget);
    setIsSubmitting(true);
    await onSubmit(
      questions.map(({ id }) => ({
        questionId: id,
        answer: String(formData.get(id)).trim(),
      })),
    );
    setIsSubmitting(false);
  };

  return (
    <Card size="sm">
      <CardContent>
        <Questionnaire
          aria-label="Questions about your request"
          items={questions.map(({ id, options }) => ({
            name: id,
            required: true,
            choices: options.map((value) => ({ value })),
          }))}
          onSubmit={handleSubmit}
          className="gap-3"
        >
          {questions.length > 1 && <QuestionnaireProgress />}
          {questions.map(({ id, question, options, allowCustom }) => (
            <QuestionnaireItem
              key={id}
              name={id}
              required
              className="max-h-[40svh] gap-3 overflow-y-auto"
            >
              <QuestionnaireTitle className="text-sm">
                {question}
              </QuestionnaireTitle>
              <QuestionnaireChoices className="gap-1.5">
                {options.map((option, index) => (
                  <QuestionnaireChoice
                    key={option}
                    value={option}
                    defaultChecked={index === RECOMMENDED_INDEX}
                    className="min-h-9 py-1.5"
                  >
                    <span>
                      {option}
                      {index === RECOMMENDED_INDEX && (
                        <QuestionnaireChoiceDescription>
                          {" "}
                          · Recommended
                        </QuestionnaireChoiceDescription>
                      )}
                    </span>
                  </QuestionnaireChoice>
                ))}
                {allowCustom && (
                  <QuestionnaireInput
                    aria-label="Your own answer"
                    placeholder="Something else"
                    maxLength={MAX_ANSWER_LENGTH}
                    className="h-9"
                  />
                )}
              </QuestionnaireChoices>
              <QuestionnaireError />
            </QuestionnaireItem>
          ))}
          <QuestionnaireActions>
            <QuestionnairePrevious
              size="icon"
              aria-label="Back"
              disabled={isSubmitting}
            >
              <ArrowLeft />
            </QuestionnairePrevious>
            <QuestionnaireNext size="md" />
            <QuestionnaireSubmit size="md" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              Submit
            </QuestionnaireSubmit>
          </QuestionnaireActions>
        </Questionnaire>
      </CardContent>
    </Card>
  );
}
