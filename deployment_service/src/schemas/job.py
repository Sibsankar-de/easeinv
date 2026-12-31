from enum import StrEnum

from pydantic import BaseModel


class JobType(StrEnum):
    WEB_STORE_PREVIEW = "WEB_STORE_PREVIEW"
    WEB_STORE_PREVIEW_STOP = "WEB_STORE_PREVIEW_STOP"


class PreviewJobPayload(BaseModel):
    store_key: str


class Job(BaseModel):
    job_id: str
    store_id: str
    type: JobType
    retry_count: int = 0
    max_retries: int = 2
    payload: PreviewJobPayload
