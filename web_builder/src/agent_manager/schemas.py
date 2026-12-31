from datetime import datetime, timezone
from enum import StrEnum
from typing import Any, Literal
from uuid import uuid4

from langgraph.graph import StateGraph
from pydantic import BaseModel, ConfigDict, Field, create_model, model_validator

WORKER_STATEMENT_STATE_KEY = "_worker_statement"


class TaskStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class ActionState(StrEnum):
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class SkillName(StrEnum):
    UIUX_DESIGNER = "uiux_designer"
    WEB_DEVELOPER = "web_developer"


class StoreContext(BaseModel):
    store_id: str
    prompt: str
    design: str
    changelog: str
    architecture: str
    agent_guidelines: str


def _require_every_field(json_schema: dict[str, Any]) -> None:
    properties = json_schema.get("properties", {})
    json_schema["required"] = list(properties)
    for field_schema in properties.values():
        field_schema.pop("default", None)


class StrictOutput(BaseModel):
    """Base for LLM outputs. Strict mode accepts neither optional nor undeclared fields."""

    model_config = ConfigDict(extra="forbid", json_schema_extra=_require_every_field)


class WorkflowNode(StrictOutput):
    node_id: str
    name: str
    skill: SkillName = Field(
        description="Assigned skill key for the agent executing this node."
    )
    work_context: str
    input_context_keys: list[str]
    output_context_keys: list[str]
    depends_on: list[str]


class WorkflowPlan(StrictOutput):
    nodes: list[WorkflowNode]


class Task(BaseModel):
    task_id: str = Field(default_factory=lambda: str(uuid4()))
    node_id: str = ""
    name: str
    skill: SkillName = SkillName.WEB_DEVELOPER
    work_context: str
    input_context_keys: list[str] = Field(default_factory=list)
    output_context_keys: list[str] = Field(default_factory=list)
    depends_on: list[str] = Field(default_factory=list)
    status: TaskStatus = TaskStatus.PENDING
    completed: bool = False

    @model_validator(mode="after")
    def _default_node_id(self) -> "Task":
        if not self.node_id:
            self.node_id = self.task_id
        return self


class PlanResult(BaseModel):
    model_config = {"arbitrary_types_allowed": True}

    graph: StateGraph | None
    task_list: list[Task]

    @property
    def tasks(self) -> list[Task]:
        return self.task_list

    def __iter__(self) -> Any:
        yield self.graph
        yield self.task_list


class NodeOutput(StrictOutput):
    outputs: dict[str, str] = Field(
        default_factory=dict,
        description="Key-value mapping for each declared output context key.",
    )
    summary: str = Field(
        default="",
        description="Summary of work completed by the agent in this stage.",
    )


def build_node_output_schema(output_keys: list[str]) -> type[NodeOutput]:
    """Names each output key as a field: in strict mode a free-form dict always comes back empty."""
    fields: dict[str, Any] = {key: (str, ...) for key in output_keys}
    outputs_schema = create_model("NodeOutputs", __base__=StrictOutput, **fields)
    return create_model(
        "NodeOutput", __base__=NodeOutput, outputs=(outputs_schema, ...)
    )


class ActionRecord(BaseModel):
    action_id: str = Field(default_factory=lambda: str(uuid4()))
    agent_run_id: str
    tool_name: str
    action_title: str
    action_state: ActionState = ActionState.RUNNING
    error: str | None = None


class AgentRunRecord(BaseModel):
    agent_run_id: str = Field(default_factory=lambda: str(uuid4()))
    job_run_id: str | None = None
    task_id: str | None = None
    stage: str = ""
    status: TaskStatus = TaskStatus.RUNNING
    actions: list[ActionRecord] = Field(default_factory=list)


class JobRunState(BaseModel):
    run_id: str = Field(default_factory=lambda: str(uuid4()))
    job_id: str
    store_id: str
    status: TaskStatus = TaskStatus.RUNNING
    tasks: list[Task] = Field(default_factory=list)
    agent_runs: list[AgentRunRecord] = Field(default_factory=list)
    actions: list[ActionRecord] = Field(default_factory=list)


class GraphExecutionResult(BaseModel):
    run_id: str = ""
    final_state: dict[str, Any] = Field(default_factory=dict)
    task_list: list[Task] = Field(default_factory=list)
    worker_statements: list[str] = Field(default_factory=list)


class VerificationResult(StrictOutput):
    passed: bool = Field(
        default=True,
        description="Whether all modified files and changes passed verification.",
    )
    issues: list[str] = Field(
        default_factory=list,
        description="List of issues discovered during verification.",
    )
    summary: str = Field(
        default="",
        description="Short summary of the verification outcome.",
    )


class ResultOutput(StrictOutput):
    changelog_entry: str = Field(
        description=(
            "Markdown list describing the changes of this run, appended to changelog.md. "
            "Empty when nothing changed."
        ),
    )
    commit_message: str = Field(
        default="chore: apply store updates",
        description="One-line git commit subject, at most 72 characters, no body.",
    )
    user_message: str = Field(
        description=(
            "Plain-language message telling the shop owner what changed in their store, "
            "at most 60 words, without file names or technical details."
        ),
    )


class EventType(StrEnum):
    TASK_EVENT = "task_event"
    ACTION_EVENT = "action_event"
    MESSAGE_EVENT = "message_event"
    QUESTIONNAIRE_EVENT = "questionnaire_event"
    USAGE_EVENT = "usage_event"
    END_EVENT = "end_event"
    ERROR_EVENT = "error_event"


class UserEventType(StrEnum):
    QUESTION_ANSWER = "question_answer"


class QuestionItem(BaseModel):
    question_id: str
    question: str
    options: list[str] = Field(min_length=1)
    allow_custom: bool = True


class QuestionAnswerItem(BaseModel):
    question_id: str
    answer: str


class QuestionAnswerEvent(BaseModel):
    event_type: Literal[UserEventType.QUESTION_ANSWER] = UserEventType.QUESTION_ANSWER
    job_id: str
    answers: list[QuestionAnswerItem] = Field(default_factory=list)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ActionLog(BaseModel):
    action_id: str
    action_state: ActionState
    action_title: str
    tool_name: str = ""
    agent_id: str = ""
    task_id: str | None = None
    stage: str = ""
    error: str | None = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class TaskEventItem(BaseModel):
    id: str
    name: str = ""
    state: TaskStatus
    action_log: list[ActionLog] = Field(default_factory=list)


class TaskEvent(BaseModel):
    event_type: Literal[EventType.TASK_EVENT] = EventType.TASK_EVENT
    job_id: str
    task_id: str | None = None
    agent_id: str | None = None
    task_list: list[TaskEventItem] = Field(default_factory=list)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ActionEvent(BaseModel):
    event_type: Literal[EventType.ACTION_EVENT] = EventType.ACTION_EVENT
    job_id: str
    agent_id: str = ""
    stage: str = ""
    action_log: ActionLog
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MessageEvent(BaseModel):
    event_type: Literal[EventType.MESSAGE_EVENT] = EventType.MESSAGE_EVENT
    job_id: str
    stage: str = ""
    agent_id: str | None = None
    message: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class QuestionnaireEvent(BaseModel):
    event_type: Literal[EventType.QUESTIONNAIRE_EVENT] = EventType.QUESTIONNAIRE_EVENT
    job_id: str
    questionnaire_id: str = Field(default_factory=lambda: str(uuid4()))
    stage: str = "planner"
    agent_id: str | None = None
    questions: list[QuestionItem]
    timeout_seconds: float
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UsageEvent(BaseModel):
    event_type: Literal[EventType.USAGE_EVENT] = EventType.USAGE_EVENT
    job_id: str
    input_tokens: int
    output_tokens: int
    total_tokens: int
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class EndEvent(BaseModel):
    event_type: Literal[EventType.END_EVENT] = EventType.END_EVENT
    job_id: str
    store_id: str = ""
    run_id: str = ""
    status: TaskStatus = TaskStatus.COMPLETED
    message: str = ""
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ErrorEvent(BaseModel):
    event_type: Literal[EventType.ERROR_EVENT] = EventType.ERROR_EVENT
    job_id: str
    run_id: str = ""
    task_id: str | None = None
    agent_id: str | None = None
    action_id: str | None = None
    stage: str = ""
    error: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
