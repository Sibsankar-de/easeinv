"use client";

import { ReactNode, useState } from "react";
import { CircleCheck, CirclePause, CircleX } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import {
  WebBuilderMessageDto,
  WebBuilderMessageStatus,
  WebBuilderTaskDto,
  WebBuilderTaskState,
} from "@/types/dto/webBuilderDto";
import { formatElapsed } from "../shared/format";
import { getPhaseIndex, RUN_PHASES, RunPhase } from "../shared/runPhases";

type StepState = WebBuilderTaskState | "waiting";
type StartedState = Exclude<StepState, WebBuilderTaskState.PENDING>;

const STEP_ICONS: Record<StartedState, ReactNode> = {
  [WebBuilderTaskState.RUNNING]: <Spinner className="text-primary" />,
  waiting: <CirclePause className="text-warning" />,
  [WebBuilderTaskState.COMPLETED]: <CircleCheck className="text-success" />,
  [WebBuilderTaskState.FAILED]: <CircleX className="text-destructive" />,
};

const CURRENT_STATE: Record<WebBuilderMessageStatus, StepState> = {
  [WebBuilderMessageStatus.PENDING]: WebBuilderTaskState.RUNNING,
  [WebBuilderMessageStatus.RUNNING]: WebBuilderTaskState.RUNNING,
  [WebBuilderMessageStatus.WAITING_FOR_ANSWER]: "waiting",
  [WebBuilderMessageStatus.COMPLETED]: WebBuilderTaskState.COMPLETED,
  [WebBuilderMessageStatus.FAILED]: WebBuilderTaskState.FAILED,
};

const getPhaseState = (run: WebBuilderMessageDto, index: number): StepState => {
  const current = getPhaseIndex(run);
  if (run.status === WebBuilderMessageStatus.COMPLETED || index < current) {
    return WebBuilderTaskState.COMPLETED;
  }
  return index === current
    ? CURRENT_STATE[run.status]
    : WebBuilderTaskState.PENDING;
};

const LINE_STATUS: Partial<Record<StartedState, "running" | "error">> = {
  [WebBuilderTaskState.RUNNING]: "running",
  [WebBuilderTaskState.FAILED]: "error",
};

const isStarted = <T extends { state: StepState }>(
  step: T,
): step is T & { state: StartedState } => step.state !== WebBuilderTaskState.PENDING;

function ElapsedTime({ startedAt }: { startedAt: string }) {
  return (
    <TraceDescription>
      {formatElapsed(useElapsedSeconds(startedAt))}
    </TraceDescription>
  );
}

function Step({
  state,
  title,
  children,
}: {
  state: StartedState;
  title: string;
  children?: ReactNode;
}) {
  return (
    <TraceLine status={LINE_STATUS[state]}>
      <TraceIcon>{STEP_ICONS[state]}</TraceIcon>
      <TraceTitle>
        {title}
        <span className="sr-only"> ({state})</span>
      </TraceTitle>
      {children}
    </TraceLine>
  );
}

/** A phase with its tasks. Open while it runs, folded once it is completed. */
function TaskPhase({
  state,
  tasks,
  children,
}: {
  state: StartedState;
  tasks: WebBuilderTaskDto[];
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState<boolean>();

  return (
    <TraceCollapsible
      open={isOpen ?? state !== WebBuilderTaskState.COMPLETED}
      onOpenChange={setIsOpen}
    >
      <TraceCollapsibleTrigger>{children}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Trace>
          {tasks.filter(isStarted).map((task) => (
            <Step key={task.id} state={task.state} title={task.name} />
          ))}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

/** Started phases of a run, with the planned tasks folded into the phase that makes them. */
export function RunTimeline({ run }: { run: WebBuilderMessageDto }) {
  const phases = RUN_PHASES.map((phase, index) => ({
    ...phase,
    state: getPhaseState(run, index),
  })).filter(isStarted);

  return (
    <Trace>
      {phases.map(({ id, title, state }) => {
        const step = (
          <Step key={id} state={state} title={title}>
            {state === WebBuilderTaskState.RUNNING && (
              <ElapsedTime startedAt={run.createdAt} />
            )}
          </Step>
        );
        if (id !== RunPhase.TASKS || !run.tasks.some(isStarted)) return step;
        return (
          <TaskPhase key={id} state={state} tasks={run.tasks}>
            {step}
          </TaskPhase>
        );
      })}
    </Trace>
  );
}
