from botocore.client import BaseClient
import httpx

from src.agent_manager.event_streamer import EventStreamer
from src.schemas.job import Job
from src.services.command_execution import CommandExecutionManager
from src.services.store_init_manager import StoreInitError, StoreInitManager
from src.settings import Settings, settings
from src.tools.create_zip import CreateZipTool
from src.workers.base import BaseJobWorker

__all__ = ["StoreInitError", "StoreInitWorker"]


class StoreInitWorker(BaseJobWorker):
    def __init__(
        self,
        command_executor: CommandExecutionManager,
        s3_client: BaseClient,
        zip_tool: CreateZipTool | None = None,
        http_client: httpx.AsyncClient | None = None,
        app_settings: Settings = settings,
        event_streamer: EventStreamer | None = None,
    ) -> None:
        self._event_streamer = event_streamer
        self._store_init_manager = StoreInitManager(
            command_executor=command_executor,
            s3_client=s3_client,
            zip_tool=zip_tool,
            http_client=http_client,
            app_settings=app_settings,
        )

    async def execute(self, job: Job) -> None:
        await self._store_init_manager.init_store(job)
        if self._event_streamer is not None:
            await self._event_streamer.emit_end_event(
                job_id=job.job_id,
                store_id=job.store_id,
                message=f"Initialized store for job {job.job_id}",
            )
