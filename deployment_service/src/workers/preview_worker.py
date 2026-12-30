from src.schemas.event import PreviewFailedEvent, PreviewRunningEvent
from src.schemas.job import Job
from src.services.preview_manager import PreviewManager
from src.services.queue_publisher import QueuePublisher
from src.workers.base import BaseJobWorker


class PreviewWorker(BaseJobWorker):
    def __init__(
        self, preview_manager: PreviewManager, publisher: QueuePublisher
    ) -> None:
        self._preview_manager: PreviewManager = preview_manager
        self._publisher: QueuePublisher = publisher

    async def execute(self, job: Job) -> None:
        url = await self._preview_manager.start_preview(
            job.store_id, job.payload.store_key
        )
        await self._publisher.publish_event(
            PreviewRunningEvent(job_id=job.job_id, url=url)
        )

    async def report_failure(self, job: Job, error: str) -> None:
        await self._publisher.publish_event(
            PreviewFailedEvent(job_id=job.job_id, error=error)
        )


class PreviewStopWorker(PreviewWorker):
    async def execute(self, job: Job) -> None:
        await self._preview_manager.stop_preview(job.payload.store_key)
