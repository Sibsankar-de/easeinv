from enum import StrEnum
from typing import Literal

from pydantic import BaseModel


class DeploymentEventType(StrEnum):
    PREVIEW_RUNNING_EVENT = "preview_running_event"
    PREVIEW_FAILED_EVENT = "preview_failed_event"
    PREVIEW_SYNC_EVENT = "preview_sync_event"


class PreviewRunningEvent(BaseModel):
    event_type: Literal[DeploymentEventType.PREVIEW_RUNNING_EVENT] = (
        DeploymentEventType.PREVIEW_RUNNING_EVENT
    )
    job_id: str
    url: str


class PreviewFailedEvent(BaseModel):
    event_type: Literal[DeploymentEventType.PREVIEW_FAILED_EVENT] = (
        DeploymentEventType.PREVIEW_FAILED_EVENT
    )
    job_id: str
    error: str


class PreviewSyncEvent(BaseModel):
    event_type: Literal[DeploymentEventType.PREVIEW_SYNC_EVENT] = (
        DeploymentEventType.PREVIEW_SYNC_EVENT
    )
    running_store_keys: list[str]


DeploymentEvent = PreviewRunningEvent | PreviewFailedEvent | PreviewSyncEvent
