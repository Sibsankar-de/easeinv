from abc import ABC, abstractmethod

from src.schemas.job import Job


class BaseJobWorker(ABC):
    @abstractmethod
    async def execute(self, job: Job) -> None: ...

    @abstractmethod
    async def report_failure(self, job: Job, error: str) -> None:
        """Called once, after the last attempt of the job failed."""
