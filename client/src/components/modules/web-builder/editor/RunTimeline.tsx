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
  WebBuilderTaskDto,
} from "@/types/dto/webBuilderDto";
import { formatElapsed } from "../shared/format";
import { getPhaseIndex, RUN_PHASES } from "../shared/runPhases";

type StepState = WebBuilderTaskDto["state"] | "waiting";
type StartedState = Exclude<StepState, "pending">;

const STEP_ICONS: Record<StartedState, ReactNode> = {
  running: <Spinner className="text-primary" />,
  waiting: <CirclePause className="text-warning" />,
  completed: <CircleCheck className="text-success" />,
  failed: <CircleX className="text-destructive" />,
};

const CURRENT_STATE: Record<WebBuilderMessageDto["status"], StepState> = {
  PENDING: "running",
  RUNNING: "running",
  WAITING_FOR_ANSWER: "waiting",
  COMPLETED: "completed",
  FAILED: "failed",
};

const getPhaseState = (run: WebBuilderMessageDto, index: number): StepState => {
  const current = getPhaseIndex(run);
  if (run.status === "COMPLETED" || index < current) return "completed";
  return index === current ? CURRENT_STATE[run.status] : "pending";
};

const LINE_STATUS: Partial<Record<StartedState, "running" | "error">> = {
  running: "running",
  failed: "error",
};

const isStarted = <T extends { state: StepState }>(
  step: T,
): step is T & { state: StartedState } => step.state !== "pending";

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
      open={isOpen ?? state !== "completed"}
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
            {state === "running" && <ElapsedTime startedAt={run.createdAt} />}
          </Step>
        );
        if (id !== "tasks" || !run.tasks.some(isStarted)) return step;
        return (
          <TaskPhase key={id} state={state} tasks={run.tasks}>
            {step}
          </TaskPhase>
        );
      })}
    </Trace>
  );
}
