"use client";

import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import { useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { WebBuilderMessageDto } from "@/types/dto/webBuilderDto";
import { formatElapsed } from "../shared/format";
import { getPhaseIndex, getRunProgress, RUN_PHASES } from "../shared/runPhases";

/** Progress of an unfinished run. */
export function RunStatusBar({ run }: { run: WebBuilderMessageDto }) {
  const elapsed = useElapsedSeconds(run.createdAt);

  return (
    <Progress value={getRunProgress(run)} className="max-w-md">
      <ProgressLabel>{RUN_PHASES[getPhaseIndex(run)].title}</ProgressLabel>
      <ProgressValue>{() => formatElapsed(elapsed)}</ProgressValue>
    </Progress>
  );
}
