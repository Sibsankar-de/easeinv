from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from src.config.rabbitmq import get_rabbitmq_config
from src.services.job_manager import JobManager
from src.services.preview_manager import PreviewManager


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    job_manager = JobManager(get_rabbitmq_config(), PreviewManager.from_settings())
    await job_manager.start()
    try:
        yield
    finally:
        await job_manager.stop()


app = FastAPI(title="easeinv_deployment_service", lifespan=lifespan)
