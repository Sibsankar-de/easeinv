from enum import StrEnum
from typing import Any

from langgraph.graph import StateGraph
from pydantic import BaseModel, Field


WORKER_STATEMENT_STATE_KEY = "_worker_statement"


class TaskStatus(StrEnum):
    PENDING = "pending"
    COMPLETED = "completed"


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


class WorkflowNode(BaseModel):
    node_id: str
    name: str
    skill: SkillName = Field(
        description="Assigned skill key for the agent executing this node."
    )
    work_context: str
    input_context_keys: list[str]
    output_context_keys: list[str]
    depends_on: list[str]


class WorkflowPlan(BaseModel):
    nodes: list[WorkflowNode]


class Task(BaseModel):
    task_id: str
    name: str
    skill: SkillName = SkillName.WEB_DEVELOPER
    work_context: str
    input_context_keys: list[str] = Field(default_factory=list)
    output_context_keys: list[str] = Field(default_factory=list)
    depends_on: list[str] = Field(default_factory=list)
    status: TaskStatus = TaskStatus.PENDING
    completed: bool = False

    @property
    def node_id(self) -> str:
        return self.task_id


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


class NodeOutput(BaseModel):
    outputs: dict[str, str] = Field(
        default_factory=dict,
        description="Key-value mapping for each declared output context key.",
    )
    summary: str = Field(
        default="",
        description="Summary of work completed by the agent in this stage.",
    )


class GraphExecutionResult(BaseModel):
    final_state: dict[str, Any] = Field(default_factory=dict)
    task_list: list[Task] = Field(default_factory=list)
    worker_statements: list[str] = Field(default_factory=list)


class VerificationResult(BaseModel):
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


class ResultOutput(BaseModel):
    changelog: str = Field(
        description="Complete updated contents for changelog.md.",
    )
    architecture: str | None = Field(
        default=None,
        description=(
            "Complete updated contents for architecture.md if architectural updates "
            "are required, otherwise None."
        ),
    )
    commit_message: str = Field(
        default="chore: apply store updates",
        description="Concise git commit message summarizing the changes.",
    )
