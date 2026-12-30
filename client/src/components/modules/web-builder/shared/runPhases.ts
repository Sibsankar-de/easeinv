import {
  WebBuilderJobType,
  WebBuilderMessageDto,
  WebBuilderMessageStatus,
  WebBuilderTaskState,
} from "@/types/dto/webBuilderDto";

const SETUP_INDEX = 0;
const PLANNING_INDEX = 1;

/** Apart from `SETUP`, the values match the reported stage. */
export enum RunPhase {
  SETUP = "setup",
  PLANNER = "planner",
  TASKS = "tasks",
  VERIFICATION = "verification",
  RESULT = "result",
}

/** Ordered phases of a run. */
export const RUN_PHASES = [
  { id: RunPhase.SETUP, title: "Getting ready" },
  { id: RunPhase.PLANNER, title: "Planning" },
  { id: RunPhase.TASKS, title: "Building" },
  { id: RunPhase.VERIFICATION, title: "Checking" },
  { id: RunPhase.RESULT, title: "Saving" },
];

export const getPhaseIndex = ({
  jobType,
  status,
  stage,
}: WebBuilderMessageDto): number => {
  if (
    jobType === WebBuilderJobType.WEB_BUILDER_STORE_INIT ||
    status === WebBuilderMessageStatus.PENDING
  ) {
    return SETUP_INDEX;
  }
  const index = RUN_PHASES.findIndex((phase) => phase.id === stage);
  return index === -1 ? PLANNING_INDEX : index;
};

const countCompletedTasks = ({ tasks }: WebBuilderMessageDto) =>
  tasks.filter((task) => task.state === WebBuilderTaskState.COMPLETED).length;

/** Overall progress in percent. Tasks advance the bar within their own phase. */
export const getRunProgress = (run: WebBuilderMessageDto): number => {
  const phaseIndex = getPhaseIndex(run);
  const isBuilding = RUN_PHASES[phaseIndex].id === RunPhase.TASKS;
  const phaseProgress =
    isBuilding && run.tasks.length > 0
      ? countCompletedTasks(run) / run.tasks.length
      : 0;
  return ((phaseIndex + phaseProgress) / RUN_PHASES.length) * 100;
};
