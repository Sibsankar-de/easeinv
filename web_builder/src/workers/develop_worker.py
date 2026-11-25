from botocore.client import BaseClient

from src.agent_manager.manager import AgentManager
from src.config.s3 import get_s3_client
from src.schemas.job import Job
from src.settings import Settings, settings
from src.utils.logger import get_logger
from src.workers.base import BaseJobWorker

logger = get_logger(__name__)


class StoreDevelopWorker(BaseJobWorker):
    def __init__(
        self,
        s3_client: BaseClient | None = None,
        app_settings: Settings = settings,
    ) -> None:
        client = s3_client if s3_client is not None else get_s3_client()
        self._agent_manager = AgentManager(s3_client=client, app_settings=app_settings)

    async def execute(self, job: Job) -> None:
        result = await self._agent_manager.run(job)
        logger.info(
            f"Workflow graph and task list generated for store {job.store_id} "
            f"(job {job.job_id}): {len(result.task_list)} task(s)"
        )
