"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/utils/cn";
import { MessageBox } from "../shared/MessageBox";
import { StorefrontPreview } from "../shared/StorefrontPreview";
import {
  applySuggestions,
  EMPTY_ANSWERS,
  getPreviewColors,
  getPreviewPages,
  getSelectedSuggestions,
  ONBOARDING_STEPS,
  toFirstRequest,
} from "./onboardingSteps";

/** Keeps all answers together within the request limit of the API. */
const MAX_ANSWER_LENGTH = 1500;

const INTRO_INDEX = -1;

const ENTER_ANIMATION =
  "animate-in duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none";

function StepHeading({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-2 text-center" aria-live="polite">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mx-auto max-w-md text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <div className={cn("flex flex-col items-center gap-6", ENTER_ANIMATION)}>
      <StepHeading
        title="Create your online store"
        text="Get a website where customers can browse and order your products. Tell us what you want, and we build it for you. You can change everything later."
      />
      <Button size="lg" onClick={onStart} className="min-h-12 px-8 text-base">
        Get started
        <ArrowRight />
      </Button>
    </div>
  );
}

export function Onboarding({
  isCreating,
  onCreate,
}: {
  isCreating: boolean;
  onCreate: (request: string) => void;
}) {
  const [answers, setAnswers] = useState(EMPTY_ANSWERS);
  const [stepIndex, setStepIndex] = useState(INTRO_INDEX);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isIntro = stepIndex === INTRO_INDEX;

  const goToStep = (index: number) => {
    setStepIndex(index);
    inputRef.current?.focus();
  };

  const renderStep = () => {
    const step = ONBOARDING_STEPS[stepIndex];
    const answer = answers[step.id];
    const isLastStep = stepIndex === ONBOARDING_STEPS.length - 1;
    const canContinue = (step.isOptional || !!answer.trim()) && !isCreating;

    const setAnswer = (value: string) =>
      setAnswers((current) => ({ ...current, [step.id]: value }));

    const handleContinue = () => {
      if (!canContinue) return;
      if (isLastStep) onCreate(toFirstRequest(answers));
      else goToStep(stepIndex + 1);
    };

    const renderContinueLabel = () => {
      if (isLastStep) return "Create store";
      if (step.isOptional && !answer.trim()) return "Skip";
      return (
        <>
          Continue
          <ArrowRight />
        </>
      );
    };

    return (
      <div className="space-y-6">
        <div key={step.id} className={cn("space-y-5", ENTER_ANIMATION)}>
          <StepHeading title={step.question} text={step.helper} />
          <ToggleGroup
            multiple
            variant="outline"
            size="sm"
            aria-label="Suggestions"
            value={getSelectedSuggestions(answer, step.suggestions)}
            onValueChange={(selected) =>
              setAnswer(applySuggestions(answer, step.suggestions, selected))
            }
            className="w-full flex-wrap justify-center"
          >
            {step.suggestions.map((suggestion) => (
              <ToggleGroupItem
                key={suggestion}
                value={suggestion}
                className="rounded-full bg-card aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary"
              >
                {suggestion}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <MessageBox
          ref={inputRef}
          autoFocus
          inputClassName="min-h-28"
          value={answer}
          onChange={setAnswer}
          onSubmit={handleContinue}
          label={step.question}
          placeholder={step.placeholder}
          maxLength={MAX_ANSWER_LENGTH}
        />
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="icon"
            aria-label="Back"
            onClick={() => goToStep(stepIndex - 1)}
            disabled={isCreating}
          >
            <ArrowLeft />
          </Button>
          <Button
            onClick={handleContinue}
            disabled={!canContinue && !isCreating}
            loading={isCreating}
          >
            {renderContinueLabel()}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <StorePageContainer className="pt-6 md:pt-10">
      <div className="mx-auto w-full max-w-2xl space-y-8">
        <div
          className={cn(
            "mx-auto max-w-md overflow-hidden mask-[linear-gradient(to_bottom,black_65%,transparent)] px-1 transition-[height] duration-500 motion-reduce:transition-none",
            isIntro ? "h-80" : "h-52",
          )}
        >
          <StorefrontPreview
            colors={getPreviewColors(answers.look)}
            pages={getPreviewPages(answers.content)}
          />
        </div>
        {isIntro ? <Intro onStart={() => goToStep(0)} /> : renderStep()}
      </div>
    </StorePageContainer>
  );
}
