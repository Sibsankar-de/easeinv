from botocore.client import BaseClient
import httpx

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
    ) -> None:
        self._store_init_manager = StoreInitManager(
            command_executor=command_executor,
            s3_client=s3_client,
            zip_tool=zip_tool,
            http_client=http_client,
            app_settings=app_settings,
        )

    async def execute(self, job: Job) -> None:
        await self._store_init_manager.init_store(job)
