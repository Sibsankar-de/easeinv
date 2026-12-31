import asyncio
from collections.abc import Callable
from datetime import datetime, timezone
import json
from typing import Any
from weakref import WeakValueDictionary
import aio_pika
from aio_pika.abc import (
    AbstractIncomingMessage,
    AbstractQueue,
    AbstractRobustChannel,
    AbstractRobustConnection,
)
from botocore.client import BaseClient
from pydantic import ValidationError

from src.agent_manager.event_streamer import EventStreamer, RabbitMQEventPublisher
from src.agent_manager.schemas import QuestionAnswerEvent, QuestionItem, TaskStatus
from src.config.rabbitmq import RabbitMQConfig, get_rabbitmq_config
from src.config.s3 import get_s3_client
from src.db.repository import JobRepository, get_job_repository
from src.schemas.job import Job, JobPausedError, JobType, QuestionnaireRecord
from src.services.command_execution import CommandExecutionManager
from src.services.easeinv_client import EaseinvApiError, EaseinvClient
from src.settings import Settings, settings
from src.utils.logger import get_logger
from src.utils.store import normalize_store_id
from src.workers.base import BaseJobWorker
from src.workers.develop_worker import StoreDevelopWorker
from src.workers.init_worker import StoreInitWorker

logger = get_logger(__name__)

WORKER_MAP: dict[JobType, type[BaseJobWorker]] = {
    JobType.WEB_BUILDER_STORE_INIT: StoreInitWorker,
    JobType.WEB_BUILDER_STORE_DEVELOP: StoreDevelopWorker,
}


class JobManager:
    WORKER_MAP: dict[JobType, type[BaseJobWorker]] = WORKER_MAP

    def __init__(
        self,
        rabbitmq_config: RabbitMQConfig | None = None,
        command_executor: CommandExecutionManager | None = None,
        s3_client: BaseClient | None = None,
        worker_factory: Callable[[JobType], BaseJobWorker] | None = None,
        worker_map: dict[JobType, type[BaseJobWorker]] | None = None,
        app_settings: Settings = settings,
        job_repository: JobRepository | None = None,
        easeinv_client: EaseinvClient | None = None,
    ) -> None:
        self.rabbitmq_config: RabbitMQConfig = (
            rabbitmq_config if rabbitmq_config is not None else get_rabbitmq_config()
        )
        self.command_executor: CommandExecutionManager | None = command_executor
        self.s3_client: BaseClient | None = s3_client
        self.worker_factory: Callable[[JobType], BaseJobWorker] | None = worker_factory
        self.worker_map: dict[JobType, type[BaseJobWorker]] = (
            worker_map if worker_map is not None else self.WORKER_MAP.copy()
        )
        self.settings: Settings = app_settings
        self.job_repository: JobRepository = (
            job_repository if job_repository is not None else get_job_repository()
        )

        self.easeinv_client: EaseinvClient = (
            easeinv_client
            if easeinv_client is not None
            else EaseinvClient(app_settings=app_settings)
        )

        self.connection: AbstractRobustConnection | None = None
        self.channel: AbstractRobustChannel | None = None
        self.main_queue: AbstractQueue | None = None
        self.event_stream_queue: AbstractQueue | None = None
        self.user_event_queue: AbstractQueue | None = None
        self.event_streamer: EventStreamer | None = None
        self.consumer_tag: str | None = None
        self.user_event_consumer_tag: str | None = None
        self._active_tasks: set[asyncio.Task[None]] = set()
        self._store_locks: WeakValueDictionary[str, asyncio.Lock] = (
            WeakValueDictionary()
        )
        self._waiting_jobs_task: asyncio.Task[None] | None = None
        self._is_running: bool = False

    async def start(self) -> None:
        self.connection = await self.rabbitmq_config.connect()
        self.channel = await self.rabbitmq_config.get_channel(self.connection)
        await self.channel.set_qos(prefetch_count=10)

        main_queue, _, _ = await self.rabbitmq_config.declare_queues(self.channel)
        self.main_queue = main_queue
        self.event_stream_queue = await self.rabbitmq_config.declare_event_stream_queue(
            self.channel
        )
        self.user_event_queue = await self.rabbitmq_config.declare_user_event_queue(
            self.channel
        )
        self.event_streamer = EventStreamer(
            publisher=RabbitMQEventPublisher(self.channel),
            queue_name=self.rabbitmq_config.event_stream_queue_name,
        )
        self.consumer_tag = await main_queue.consume(self._on_message)
        self.user_event_consumer_tag = await self.user_event_queue.consume(
            self._on_user_event_message
        )
        self._waiting_jobs_task = asyncio.create_task(self._check_waiting_jobs())
        self._is_running = True
        logger.info(
            f"JobManager started listening on queue {self.rabbitmq_config.job_queue_name} "
            f"and user event queue {self.rabbitmq_config.user_event_queue_name}"
        )

    async def stop(self) -> None:
        self._is_running = False

        if self._waiting_jobs_task is not None:
            self._waiting_jobs_task.cancel()
            await asyncio.gather(self._waiting_jobs_task, return_exceptions=True)

        if self.consumer_tag and self.main_queue:
            try:
                await self.main_queue.cancel(self.consumer_tag)
            except Exception as error:
                logger.warning(
                    f"Error cancelling consumer tag {self.consumer_tag}: {error}"
                )

        if self.user_event_consumer_tag and self.user_event_queue:
            try:
                await self.user_event_queue.cancel(self.user_event_consumer_tag)
            except Exception as error:
                logger.warning(
                    f"Error cancelling user event consumer tag {self.user_event_consumer_tag}: {error}"
                )

        if self._active_tasks:
            for task in list(self._active_tasks):
                task.cancel()
            await asyncio.gather(*self._active_tasks, return_exceptions=True)
            self._active_tasks.clear()

        if self.channel and not self.channel.is_closed:
            await self.channel.close()
        if self.connection and not self.connection.is_closed:
            await self.connection.close()

        logger.info("JobManager stopped")

    async def _on_message(self, message: AbstractIncomingMessage) -> None:
        task: asyncio.Task[None] = asyncio.create_task(self._process_message(message))
        self._active_tasks.add(task)
        task.add_done_callback(self._active_tasks.discard)

    async def _on_user_event_message(self, message: AbstractIncomingMessage) -> None:
        try:
            raw_body = message.body.decode("utf-8")
            data = json.loads(raw_body)
            event = QuestionAnswerEvent.model_validate(data)
        except (UnicodeDecodeError, json.JSONDecodeError, ValidationError) as err:
            logger.warning(f"Invalid user event payload: {err}")
            await message.ack()
            return

        try:
            is_saved = await self.job_repository.record_answers(
                event.job_id, [answer.model_dump() for answer in event.answers]
            )
        except Exception as error:
            logger.error(f"Could not save answers for job {event.job_id}: {error}")
            await asyncio.sleep(self.rabbitmq_config.retry_delay_ms / 1000)
            await message.nack(requeue=True)
            return

        if not is_saved:
            logger.warning(f"Job {event.job_id} has no open questions")
        await message.ack()
        await self._release_waiting_jobs()

    async def _check_waiting_jobs(self) -> None:
        while True:
            await self._release_waiting_jobs()
            await asyncio.sleep(self.settings.WAITING_JOBS_CHECK_INTERVAL_SECONDS)

    async def _release_waiting_jobs(self) -> None:
        """An error only delays the jobs until the next check."""
        try:
            released = await self.job_repository.release_waiting_jobs(self._publish_job)
        except Exception as error:
            logger.warning(f"Could not check for waiting jobs: {error}")
            return
        if released:
            logger.info(f"Continued {released} waiting job(s)")

    async def _publish_job(self, job: Job) -> None:
        await self._publish_to_queue(
            queue_name=self.rabbitmq_config.job_queue_name,
            payload=job.model_dump_json(),
        )

    async def _process_message(self, message: AbstractIncomingMessage) -> None:
        try:
            raw_body = message.body.decode("utf-8")
            data = json.loads(raw_body)
        except (UnicodeDecodeError, json.JSONDecodeError) as decode_err:
            logger.error(f"Failed to decode message: {decode_err}")
            await self._publish_to_queue(
                queue_name=self.rabbitmq_config.dlq_name,
                payload=message.body,
                headers={"x-error-reason": f"Malformed payload: {decode_err}"},
            )
            await message.ack()
            return

        try:
            job = Job.model_validate(data)
        except ValidationError as val_err:
            logger.error(f"Invalid job schema: {val_err}")
            await self._publish_to_queue(
                queue_name=self.rabbitmq_config.dlq_name,
                payload=raw_body,
                headers={"x-error-reason": f"Validation error: {val_err}"},
            )
            await message.ack()
            return

        if job.expiry is not None:
            now_utc = datetime.now(timezone.utc)
            expiry_utc = (
                job.expiry
                if job.expiry.tzinfo
                else job.expiry.replace(tzinfo=timezone.utc)
            )
            if expiry_utc < now_utc:
                logger.warning(f"Job {job.job_id} has expired at {job.expiry}")
                await self._publish_to_queue(
                    queue_name=self.rabbitmq_config.dlq_name,
                    payload=job.model_dump_json(),
                    headers={"x-error-reason": "Job expired"},
                )
                await self._emit_failed_end_event(job, "Job expired")
                await message.ack()
                return

        try:
            await self._execute_job(job)
            await message.ack()
            logger.info(f"Successfully processed job {job.job_id} ({job.type})")
        except JobPausedError as pause:
            await self._emit_questions(pause.questionnaire)
            await message.ack()
        except Exception as error:
            logger.error(f"Execution failed for job {job.job_id}: {error}")
            await self._handle_failure(job, message, str(error))

    async def _emit_questions(self, questionnaire: QuestionnaireRecord) -> None:
        seconds_left = max(1.0, questionnaire.seconds_left)
        if self.event_streamer is not None:
            await self.event_streamer.emit_questionnaire_event(
                job_id=questionnaire.job_id,
                questions=[
                    QuestionItem.model_validate(question)
                    for question in questionnaire.questions
                ],
                timeout_seconds=seconds_left,
                questionnaire_id=questionnaire.questionnaire_id,
            )
        logger.info(
            f"Job {questionnaire.job_id} waits up to {seconds_left:.0f}s for answers"
        )

    async def _execute_job(self, job: Job) -> None:
        # Jobs of one store share a workspace, so one must not clean up under another.
        store_lock = self._store_locks.setdefault(
            normalize_store_id(job.store_id), asyncio.Lock()
        )
        async with store_lock:
            if not await self._start_job(job):
                logger.info(f"Dropped job {job.job_id}, which the server has already ended")
                return
            worker = self._get_worker(job.type)
            try:
                await worker.execute(job)
            finally:
                await self._cleanup_workspace(job)

    async def _start_job(self, job: Job) -> bool:
        """An unreachable server does not stop the job: its events are queued anyway."""
        try:
            return await self.easeinv_client.start_job(
                job.job_id, job.retry_count
            )
        except EaseinvApiError as error:
            logger.warning(f"Could not report the start of job {job.job_id}: {error}")
            return True

    async def _cleanup_workspace(self, job: Job) -> None:
        if self.command_executor is None:
            return
        try:
            await self.command_executor.remove_store_workspace(job.store_id)
            logger.info(f"Removed workspace of store {job.store_id}")
        except Exception as error:
            logger.warning(
                f"Failed to remove workspace of store {job.store_id} "
                f"after job {job.job_id}: {error}"
            )

    def _get_worker(self, job_type: JobType) -> BaseJobWorker:
        if self.worker_factory is not None:
            return self.worker_factory(job_type)

        worker_class = self.worker_map.get(job_type)
        if worker_class is None:
            raise ValueError(f"Unsupported job type: {job_type}")

        return self._instantiate_worker(worker_class)

    def _instantiate_worker(self, worker_class: type[BaseJobWorker]) -> BaseJobWorker:
        if issubclass(worker_class, StoreInitWorker):
            if self.command_executor is None:
                raise RuntimeError(
                    "CommandExecutionManager is not configured for StoreInitWorker"
                )
            client = self.s3_client if self.s3_client is not None else get_s3_client()
            return worker_class(
                command_executor=self.command_executor,
                s3_client=client,
                app_settings=self.settings,
                event_streamer=self.event_streamer,
            )

        if issubclass(worker_class, StoreDevelopWorker):
            if self.command_executor is None:
                raise RuntimeError(
                    "CommandExecutionManager is not configured for StoreDevelopWorker"
                )
            client = self.s3_client if self.s3_client is not None else get_s3_client()
            return worker_class(
                command_executor=self.command_executor,
                s3_client=client,
                app_settings=self.settings,
                event_streamer=self.event_streamer,
                job_repository=self.job_repository,
            )

        try:
            return worker_class()
        except TypeError as error:
            raise ValueError(
                f"Unable to instantiate worker class {worker_class}: {error}"
            ) from error

    async def _handle_failure(
        self, job: Job, message: AbstractIncomingMessage, error_message: str
    ) -> None:
        if job.retry_count + 1 <= job.max_retries:
            job.retry_count += 1
            logger.info(
                f"Retrying job {job.job_id} from stage {job.stage} "
                f"(attempt {job.retry_count}/{job.max_retries})"
            )
            await self._publish_to_queue(
                queue_name=self.rabbitmq_config.retry_queue_name,
                payload=job.model_dump_json(),
                headers={"x-error-reason": error_message},
            )
        else:
            logger.error(
                f"Job {job.job_id} exceeded max retries ({job.max_retries}). Routing to DLQ."
            )
            await self._publish_to_queue(
                queue_name=self.rabbitmq_config.dlq_name,
                payload=job.model_dump_json(),
                headers={"x-error-reason": f"Max retries exceeded: {error_message}"},
            )
            await self._emit_failed_end_event(
                job, f"Max retries exceeded: {error_message}"
            )

        await message.ack()

    async def _emit_failed_end_event(self, job: Job, reason: str) -> None:
        if self.event_streamer is None:
            return
        await self.event_streamer.emit_end_event(
            job_id=job.job_id,
            store_id=job.store_id,
            status=TaskStatus.FAILED,
            message=reason,
        )

    async def _publish_to_queue(
        self,
        queue_name: str,
        payload: str | bytes,
        headers: dict[str, Any] | None = None,
    ) -> None:
        if self.channel is None or self.channel.is_closed:
            raise RuntimeError("RabbitMQ channel is not available for publishing")

        body = payload.encode("utf-8") if isinstance(payload, str) else payload
        msg = aio_pika.Message(
            body=body,
            delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            content_type="application/json",
            headers=headers,
        )
        await self.channel.default_exchange.publish(msg, routing_key=queue_name)
