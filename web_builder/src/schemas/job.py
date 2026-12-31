from datetime import datetime, timezone
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, Field


class JobType(StrEnum):
    WEB_BUILDER_STORE_INIT = "WEB_BUILDER_STORE_INIT"
    WEB_BUILDER_STORE_DEVELOP = "WEB_BUILDER_STORE_DEVELOP"


class JobPayload(BaseModel):
    prompt: str


class Job(BaseModel):
    job_id: str
    store_id: str
    type: JobType
    stage: int = Field(
        default=0,
        description="Stage the job reached, attached by the web builder. 0 means not started.",
    )
    retry_count: int = 0
    max_retries: int = 3
    expiry: datetime | None = None
    payload: JobPayload = Field(default_factory=lambda: JobPayload(prompt=""))


class JobStatus(StrEnum):
    RUNNING = "running"
    WAITING = "waiting"
    COMPLETED = "completed"
    FAILED = "failed"


class StageRecord(BaseModel):
    """Saved agent session of one stage: its conversation, and its output once completed."""

    stage: int
    name: str
    status: JobStatus
    messages: list[dict[str, Any]] = Field(default_factory=list)
    output: Any = None
    error: str | None = None
    input_tokens: int = 0
    cached_tokens: int = 0
    output_tokens: int = 0


class JobRecord(BaseModel):
    job_id: str
    status: JobStatus
    base_commit: str | None = None
    stages: dict[int, StageRecord] = Field(default_factory=dict)


class QuestionnaireRecord(BaseModel):
    """Questions of a job to the shop owner. A job asks only once."""

    job_id: str
    questionnaire_id: str
    job: Job = Field(description="Message that continues the job.")
    questions: list[dict[str, Any]]
    answers: list[dict[str, Any]] | None = None
    expires_at: datetime

    @property
    def seconds_left(self) -> float:
        return (self.expires_at - datetime.now(timezone.utc)).total_seconds()


class JobPausedError(Exception):
    """Ends the attempt of a job that has to wait for the shop owner. It is not a failure."""

    def __init__(self, questionnaire: QuestionnaireRecord) -> None:
        super().__init__(f"Job {questionnaire.job_id} waits for the shop owner")
        self.questionnaire = questionnaire
