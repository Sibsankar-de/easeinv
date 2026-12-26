import { WebBuilderMessageDto } from "@/types/dto/webBuilderDto";

const SETUP_INDEX = 0;
const PLANNING_INDEX = 1;

/** Ordered phases of a run. Apart from `setup`, ids match the reported stage. */
export const RUN_PHASES = [
  { id: "setup", title: "Getting ready" },
  { id: "planner", title: "Planning" },
  { id: "tasks", title: "Building" },
  { id: "verification", title: "Checking" },
  { id: "result", title: "Saving" },
];

export const getPhaseIndex = ({
  jobType,
  status,
  stage,
}: WebBuilderMessageDto): number => {
  if (jobType === "WEB_BUILDER_STORE_INIT" || status === "PENDING") {
    return SETUP_INDEX;
  }
  const index = RUN_PHASES.findIndex((phase) => phase.id === stage);
  return index === -1 ? PLANNING_INDEX : index;
};

const countCompletedTasks = ({ tasks }: WebBuilderMessageDto) =>
  tasks.filter((task) => task.state === "completed").length;

/** Overall progress in percent. Tasks advance the bar within their own phase. */
export const getRunProgress = (run: WebBuilderMessageDto): number => {
  const phaseIndex = getPhaseIndex(run);
  const isBuilding = RUN_PHASES[phaseIndex].id === "tasks";
  const phaseProgress =
    isBuilding && run.tasks.length > 0
      ? countCompletedTasks(run) / run.tasks.length
      : 0;
  return ((phaseIndex + phaseProgress) / RUN_PHASES.length) * 100;
};
