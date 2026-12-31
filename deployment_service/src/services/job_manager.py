import asyncio

from aio_pika.abc import (
    AbstractIncomingMessage,
    AbstractQueue,
    AbstractRobustConnection,
)
from pydantic import ValidationError

from src.config.rabbitmq import RabbitMQConfig
from src.schemas.event import PreviewSyncEvent
from src.schemas.job import Job, JobType
from src.services.preview_manager import PreviewManager
from src.services.queue_publisher import QueuePublisher
from src.utils.logger import get_logger
from src.workers.base import BaseJobWorker
from src.workers.preview_worker import PreviewStopWorker, PreviewWorker

logger = get_logger(__name__)

MAX_CONCURRENT_JOBS = 2
# Build output can exceed the size RabbitMQ accepts for message headers.
MAX_ERROR_REASON_LENGTH = 2000


class JobManager:
    def __init__(
        self, rabbitmq_config: RabbitMQConfig, preview_manager: PreviewManager
    ) -> None:
        self._rabbitmq_config: RabbitMQConfig = rabbitmq_config
        self._preview_manager: PreviewManager = preview_manager
        self._connection: AbstractRobustConnection | None = None
        self._publisher: QueuePublisher | None = None
        self._workers: dict[JobType, BaseJobWorker] = {}
        self._active_tasks: set[asyncio.Task[None]] = set()
        self._latest_job_ids: dict[str, str] = {}

    async def start(self) -> None:
        running_store_keys = await self._preview_manager.restore_previews()

        self._connection = await self._rabbitmq_config.connect()
        channel = await self._rabbitmq_config.get_channel(self._connection)
        await channel.set_qos(prefetch_count=MAX_CONCURRENT_JOBS)
        job_queue: AbstractQueue = await self._rabbitmq_config.declare_job_queues(
            channel
        )
        await self._rabbitmq_config.declare_event_queue(channel)

        publisher = QueuePublisher(channel, self._rabbitmq_config.event_queue_name)
        self._publisher = publisher
        self._workers = {
            JobType.WEB_STORE_PREVIEW: PreviewWorker(self._preview_manager, publisher),
            JobType.WEB_STORE_PREVIEW_STOP: PreviewStopWorker(
                self._preview_manager, publisher
            ),
        }

        # Sent before consuming, so it cannot undo the result of a new job.
        await publisher.publish_event(
            PreviewSyncEvent(running_store_keys=running_store_keys)
        )
        await job_queue.consume(self._on_message)
        logger.info(
            f"JobManager started listening on queue {self._rabbitmq_config.job_queue_name}"
        )

    async def stop(self) -> None:
        for task in self._active_tasks:
            task.cancel()
        await asyncio.gather(*self._active_tasks, return_exceptions=True)
        if self._connection is not None:
            await self._connection.close()
        logger.info("JobManager stopped")

    async def _on_message(self, message: AbstractIncomingMessage) -> None:
        task = asyncio.create_task(self._process_message(message))
        self._active_tasks.add(task)
        task.add_done_callback(self._active_tasks.discard)

    async def _process_message(self, message: AbstractIncomingMessage) -> None:
        try:
            job = Job.model_validate_json(message.body)
        except ValidationError as error:
            logger.error(f"Invalid job: {error}")
            await self._move_to_dlq(message.body, f"Invalid job: {error}")
            await message.ack()
            return

        if self._is_superseded(job):
            logger.info(f"Skipping retry of job {job.job_id}: a newer job exists")
            await message.ack()
            return

        try:
            await self._workers[job.type].execute(job)
            logger.info(f"Successfully processed job {job.job_id} ({job.type})")
        except Exception as error:
            logger.error(f"Execution failed for job {job.job_id}: {error}")
            await self._handle_failure(job, str(error))
        await message.ack()

    def _is_superseded(self, job: Job) -> bool:
        # A late retry would take down the preview that a newer job already published, or bring a stopped one back.
        if job.retry_count == 0:
            self._latest_job_ids[job.store_id] = job.job_id
        return self._latest_job_ids.get(job.store_id, job.job_id) != job.job_id

    async def _handle_failure(self, job: Job, error: str) -> None:
        if job.retry_count < job.max_retries:
            job.retry_count += 1
            logger.info(
                f"Retrying job {job.job_id} (attempt {job.retry_count}/{job.max_retries})"
            )
            await self._publisher.publish(
                self._rabbitmq_config.retry_queue_name, job.model_dump_json().encode()
            )
            return

        await self._move_to_dlq(job.model_dump_json().encode(), error)
        await self._workers[job.type].report_failure(job, error)

    async def _move_to_dlq(self, body: bytes, reason: str) -> None:
        await self._publisher.publish(
            self._rabbitmq_config.dlq_name,
            body,
            headers={"x-error-reason": reason[-MAX_ERROR_REASON_LENGTH:]},
        )
