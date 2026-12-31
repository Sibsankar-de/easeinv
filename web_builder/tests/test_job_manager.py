import asyncio
from datetime import datetime, timedelta, timezone
import json
import unittest
from unittest.mock import AsyncMock, MagicMock

from pydantic import BaseModel

from src.agent_manager.schemas import (
    QuestionAnswerEvent,
    QuestionAnswerItem,
    TaskStatus,
)
from src.config.rabbitmq import RabbitMQConfig
from src.schemas.job import (
    Job,
    JobPausedError,
    JobPayload,
    JobStatus,
    JobType,
    QuestionnaireRecord,
    StageRecord,
)
from src.services.easeinv_client import EaseinvApiError
from src.services.job_manager import JobManager, WORKER_MAP
from src.workers.base import BaseJobWorker
from src.tools.enums import ToolName
from src.workers.develop_worker import StoreDevelopWorker
from src.workers.init_worker import StoreInitWorker
from tests.fakes import InMemoryJobRepository


class DummyWorker(BaseJobWorker):
    def __init__(self, should_fail: bool = False) -> None:
        self.should_fail: bool = should_fail
        self.executed_jobs: list[Job] = []

    async def execute(self, job: Job) -> None:
        if self.should_fail:
            raise RuntimeError("Dummy worker deliberate failure")
        self.executed_jobs.append(job)


class ParameterizedWorker(BaseJobWorker):
    def __init__(self, required_arg: str) -> None:
        self.required_arg = required_arg

    async def execute(self, job: Job) -> None:
        pass


class TestJobManager(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.rabbitmq_config = RabbitMQConfig(
            connection_uri="amqp://localhost",
            job_queue_name="test_job_queue",
            retry_delay_ms=2000,
        )
        self.worker = DummyWorker()
        self.repository = InMemoryJobRepository()
        self.easeinv_client = AsyncMock()
        self.easeinv_client.start_job.return_value = True
        self.job_manager = JobManager(
            rabbitmq_config=self.rabbitmq_config,
            worker_factory=lambda _: self.worker,
            job_repository=self.repository,
            easeinv_client=self.easeinv_client,
        )

        mock_channel = MagicMock()
        mock_exchange = MagicMock()
        mock_exchange.publish = AsyncMock()
        mock_channel.default_exchange = mock_exchange
        mock_channel.is_closed = False
        self.job_manager.channel = mock_channel
        self.mock_exchange = mock_exchange

    async def test_process_valid_job_success(self) -> None:
        job = Job(
            job_id="job-10",
            store_id="store-10",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Build modern store"),
        )
        message = MagicMock()
        message.body = job.model_dump_json().encode("utf-8")
        message.ack = AsyncMock()

        await self.job_manager._process_message(message)

        self.assertEqual(len(self.worker.executed_jobs), 1)
        self.assertEqual(self.worker.executed_jobs[0].job_id, "job-10")
        message.ack.assert_called_once()
        self.mock_exchange.publish.assert_not_called()

    async def test_job_ended_by_the_server_is_dropped(self) -> None:
        self.easeinv_client.start_job.return_value = False
        message = self._job_message("job-ended", "s")
        await self.job_manager._process_message(message)
        self.assertEqual(self.worker.executed_jobs, [])
        message.ack.assert_awaited_once()
        self.mock_exchange.publish.assert_not_awaited()

    async def test_job_runs_when_the_server_is_unreachable(self) -> None:
        self.easeinv_client.start_job.side_effect = EaseinvApiError("down")
        await self.job_manager._process_message(self._job_message("job-1", "s"))
        self.assertEqual(len(self.worker.executed_jobs), 1)

    async def test_process_malformed_json_routes_to_dlq(self) -> None:
        message = MagicMock()
        message.body = b"not-valid-json"
        message.ack = AsyncMock()

        await self.job_manager._process_message(message)

        message.ack.assert_called_once()
        self.mock_exchange.publish.assert_called_once()
        call_args = self.mock_exchange.publish.call_args
        self.assertEqual(call_args.kwargs["routing_key"], "test_job_queue_dlq")

    async def test_process_validation_error_routes_to_dlq(self) -> None:
        message = MagicMock()
        message.body = json.dumps({"job_id": "missing_fields"}).encode("utf-8")
        message.ack = AsyncMock()

        await self.job_manager._process_message(message)

        message.ack.assert_called_once()
        self.mock_exchange.publish.assert_called_once()
        call_args = self.mock_exchange.publish.call_args
        self.assertEqual(call_args.kwargs["routing_key"], "test_job_queue_dlq")

    async def test_process_expired_job_routes_to_dlq(self) -> None:
        expired_time = datetime.now(timezone.utc) - timedelta(hours=1)
        job = Job(
            job_id="job-expired",
            store_id="store-expired",
            type=JobType.WEB_BUILDER_STORE_INIT,
            expiry=expired_time,
            payload=JobPayload(prompt="Expired store"),
        )
        message = MagicMock()
        message.body = job.model_dump_json().encode("utf-8")
        message.ack = AsyncMock()

        await self.job_manager._process_message(message)

        message.ack.assert_called_once()
        self.assertEqual(len(self.worker.executed_jobs), 0)
        self.mock_exchange.publish.assert_called_once()
        call_args = self.mock_exchange.publish.call_args
        self.assertEqual(call_args.kwargs["routing_key"], "test_job_queue_dlq")

    async def test_worker_failure_routes_to_retry_queue(self) -> None:
        failing_worker = DummyWorker(should_fail=True)
        self.job_manager.worker_factory = lambda _: failing_worker

        job = Job(
            job_id="job-retry",
            store_id="store-retry",
            type=JobType.WEB_BUILDER_STORE_INIT,
            retry_count=0,
            max_retries=3,
            payload=JobPayload(prompt="Retry store"),
        )
        message = MagicMock()
        message.body = job.model_dump_json().encode("utf-8")
        message.ack = AsyncMock()

        await self.job_manager._process_message(message)

        message.ack.assert_called_once()
        self.mock_exchange.publish.assert_called_once()
        call_args = self.mock_exchange.publish.call_args
        self.assertEqual(call_args.kwargs["routing_key"], "test_job_queue_retry")

        published_msg = call_args.args[0]
        published_data = json.loads(published_msg.body.decode("utf-8"))
        self.assertEqual(published_data["retry_count"], 1)

    async def test_worker_failure_exceeding_max_retries_routes_to_dlq(self) -> None:
        failing_worker = DummyWorker(should_fail=True)
        self.job_manager.worker_factory = lambda _: failing_worker

        job = Job(
            job_id="job-dlq",
            store_id="store-dlq",
            type=JobType.WEB_BUILDER_STORE_INIT,
            retry_count=3,
            max_retries=3,
            payload=JobPayload(prompt="DLQ store"),
        )
        message = MagicMock()
        message.body = job.model_dump_json().encode("utf-8")
        message.ack = AsyncMock()

        await self.job_manager._process_message(message)

        message.ack.assert_called_once()
        self.mock_exchange.publish.assert_called_once()
        call_args = self.mock_exchange.publish.call_args
        self.assertEqual(call_args.kwargs["routing_key"], "test_job_queue_dlq")

    async def _process_with_streamer(self, job: Job) -> AsyncMock:
        streamer = MagicMock()
        streamer.emit_end_event = AsyncMock()
        self.job_manager.event_streamer = streamer
        message = MagicMock()
        message.body = job.model_dump_json().encode("utf-8")
        message.ack = AsyncMock()

        await self.job_manager._process_message(message)
        return streamer.emit_end_event

    async def test_dead_lettered_job_emits_failed_end_event(self) -> None:
        self.worker.should_fail = True
        emit_end_event = await self._process_with_streamer(
            Job(
                job_id="job-dead",
                store_id="store-dead",
                type=JobType.WEB_BUILDER_STORE_DEVELOP,
                retry_count=3,
                max_retries=3,
            )
        )

        emit_end_event.assert_awaited_once()
        self.assertEqual(emit_end_event.call_args.kwargs["job_id"], "job-dead")
        self.assertEqual(
            emit_end_event.call_args.kwargs["status"], TaskStatus.FAILED
        )

    async def test_expired_job_emits_failed_end_event(self) -> None:
        emit_end_event = await self._process_with_streamer(
            Job(
                job_id="job-late",
                store_id="store-late",
                type=JobType.WEB_BUILDER_STORE_DEVELOP,
                expiry=datetime.now(timezone.utc) - timedelta(hours=1),
            )
        )

        emit_end_event.assert_awaited_once()
        self.assertEqual(
            emit_end_event.call_args.kwargs["status"], TaskStatus.FAILED
        )

    async def test_retried_job_does_not_emit_end_event(self) -> None:
        self.worker.should_fail = True
        emit_end_event = await self._process_with_streamer(
            Job(
                job_id="job-retry",
                store_id="store-retry",
                type=JobType.WEB_BUILDER_STORE_DEVELOP,
            )
        )

        emit_end_event.assert_not_awaited()

    def test_default_worker_map_contains_init_worker(self) -> None:
        self.assertIn(JobType.WEB_BUILDER_STORE_INIT, WORKER_MAP)
        self.assertEqual(WORKER_MAP[JobType.WEB_BUILDER_STORE_INIT], StoreInitWorker)
        self.assertEqual(JobManager.WORKER_MAP, WORKER_MAP)

    def test_get_worker_with_default_worker_map(self) -> None:
        manager_no_executor = JobManager(
            rabbitmq_config=self.rabbitmq_config,
            command_executor=None,
        )
        with self.assertRaises(RuntimeError) as ctx:
            manager_no_executor._get_worker(JobType.WEB_BUILDER_STORE_INIT)
        self.assertIn("CommandExecutionManager is not configured for StoreInitWorker", str(ctx.exception))

        mock_executor = MagicMock()
        mock_s3 = MagicMock()
        manager_with_executor = JobManager(
            rabbitmq_config=self.rabbitmq_config,
            command_executor=mock_executor,
            s3_client=mock_s3,
        )
        worker = manager_with_executor._get_worker(JobType.WEB_BUILDER_STORE_INIT)
        self.assertIsInstance(worker, StoreInitWorker)

    def test_get_worker_with_custom_worker_map(self) -> None:
        custom_map: dict[JobType, type[BaseJobWorker]] = {
            JobType.WEB_BUILDER_STORE_INIT: DummyWorker,
        }
        manager = JobManager(
            rabbitmq_config=self.rabbitmq_config,
            worker_map=custom_map,
        )
        worker = manager._get_worker(JobType.WEB_BUILDER_STORE_INIT)
        self.assertIsInstance(worker, DummyWorker)

    def test_get_worker_unimplemented_type_raises(self) -> None:
        manager = JobManager(
            rabbitmq_config=self.rabbitmq_config, command_executor=MagicMock()
        )
        worker = manager._get_worker(JobType.WEB_BUILDER_STORE_DEVELOP)
        self.assertIsInstance(worker, StoreDevelopWorker)
        names = {tool.name for tool in worker._agent_manager._planner._tools}
        self.assertLessEqual(
            {ToolName.READ_FILE, ToolName.UPDATE_FILE, ToolName.CREATE_FILE_OR_FOLDER},
            names,
        )
        self.assertNotIn(ToolName.CREATE_ZIP, names)

    def test_get_worker_unsupported_type_raises(self) -> None:
        manager = JobManager(
            rabbitmq_config=self.rabbitmq_config,
            worker_map={},
        )
        with self.assertRaises(ValueError) as ctx:
            manager._get_worker(JobType.WEB_BUILDER_STORE_INIT)
        self.assertIn("Unsupported job type", str(ctx.exception))

    def test_instantiate_worker_invalid_signature_raises(self) -> None:
        manager = JobManager(
            rabbitmq_config=self.rabbitmq_config,
            worker_map={JobType.WEB_BUILDER_STORE_INIT: ParameterizedWorker},
        )
        with self.assertRaises(ValueError) as ctx:
            manager._get_worker(JobType.WEB_BUILDER_STORE_INIT)
        self.assertIn("Unable to instantiate worker class", str(ctx.exception))

    async def test_start_and_stop_lifecycle(self) -> None:
        mock_conn = MagicMock()
        mock_channel = MagicMock()
        mock_channel.set_qos = AsyncMock()
        mock_channel.is_closed = False
        mock_channel.close = AsyncMock()
        mock_conn.is_closed = False
        mock_conn.close = AsyncMock()

        mock_main_q = MagicMock()
        mock_main_q.consume = AsyncMock(return_value="tag-123")
        mock_main_q.cancel = AsyncMock()

        mock_user_q = MagicMock()
        mock_user_q.consume = AsyncMock(return_value="user-tag-456")
        mock_user_q.cancel = AsyncMock()

        self.rabbitmq_config.connect = AsyncMock(return_value=mock_conn)
        self.rabbitmq_config.get_channel = AsyncMock(return_value=mock_channel)
        self.rabbitmq_config.declare_queues = AsyncMock(
            return_value=(mock_main_q, MagicMock(), MagicMock())
        )
        self.rabbitmq_config.declare_event_stream_queue = AsyncMock(
            return_value=MagicMock()
        )
        self.rabbitmq_config.declare_user_event_queue = AsyncMock(
            return_value=mock_user_q
        )

        manager = JobManager(
            rabbitmq_config=self.rabbitmq_config,
            worker_factory=lambda _: self.worker,
            job_repository=self.repository,
        )

        await manager.start()
        self.assertTrue(manager._is_running)
        self.assertEqual(manager.consumer_tag, "tag-123")
        self.assertEqual(manager.user_event_consumer_tag, "user-tag-456")
        mock_channel.set_qos.assert_called_once_with(prefetch_count=10)
        mock_main_q.consume.assert_called_once()
        mock_user_q.consume.assert_called_once()

        await manager.stop()
        self.assertFalse(manager._is_running)
        mock_main_q.cancel.assert_called_once_with("tag-123")
        mock_user_q.cancel.assert_called_once_with("user-tag-456")
        mock_channel.close.assert_called_once()
        mock_conn.close.assert_called_once()

    async def _pause_job(self) -> tuple[Job, QuestionnaireRecord]:
        """Leaves the job as an attempt does that has just asked its questions."""
        job = Job(
            job_id="job-99", store_id="s", type=JobType.WEB_BUILDER_STORE_DEVELOP, stage=1
        )
        await self.repository.open_job(job)
        questionnaire = QuestionnaireRecord(
            job_id="job-99",
            questionnaire_id="q-1",
            job=job,
            questions=[{"question_id": "q1", "question": "?", "options": ["A"]}],
            expires_at=datetime.now(timezone.utc) + timedelta(hours=12),
        )
        await self.repository.open_questionnaire(questionnaire)
        await self.repository.save_stage(
            "job-99", StageRecord(stage=1, name="planner", status=JobStatus.WAITING)
        )
        return job, questionnaire

    def _build_message(self, model: BaseModel) -> MagicMock:
        message = MagicMock()
        message.body = model.model_dump_json().encode("utf-8")
        message.ack = AsyncMock()
        message.nack = AsyncMock()
        return message

    async def test_paused_job_is_acknowledged_and_emits_its_questions(self) -> None:
        job, questionnaire = await self._pause_job()
        self.worker.execute = AsyncMock(side_effect=JobPausedError(questionnaire))
        self.job_manager.event_streamer = AsyncMock()
        message = self._build_message(job)

        await self.job_manager._process_message(message)

        message.ack.assert_awaited_once()
        self.mock_exchange.publish.assert_not_awaited()
        event = self.job_manager.event_streamer.emit_questionnaire_event.call_args.kwargs
        self.assertEqual(event["questionnaire_id"], "q-1")
        self.assertAlmostEqual(event["timeout_seconds"], 12 * 3600, delta=5)
        self.job_manager.event_streamer.emit_end_event.assert_not_awaited()

    async def test_answers_are_saved_and_continue_the_job_once(self) -> None:
        _, questionnaire = await self._pause_job()
        event = QuestionAnswerEvent(
            job_id="job-99", answers=[QuestionAnswerItem(question_id="q1", answer="B")]
        )
        message = self._build_message(event)
        await self.job_manager._on_user_event_message(message)
        await self.job_manager._release_waiting_jobs()

        message.ack.assert_awaited_once()
        self.assertEqual(questionnaire.answers, [{"question_id": "q1", "answer": "B"}])
        self.mock_exchange.publish.assert_awaited_once()
        sent = self.mock_exchange.publish.call_args
        self.assertEqual(sent.kwargs["routing_key"], "test_job_queue")
        self.assertEqual(Job.model_validate_json(sent.args[0].body).job_id, "job-99")

    async def test_check_continues_only_expired_jobs_and_survives_errors(self) -> None:
        _, questionnaire = await self._pause_job()
        await self.job_manager._release_waiting_jobs()
        self.mock_exchange.publish.assert_not_awaited()

        questionnaire.expires_at = datetime.now(timezone.utc)
        self.mock_exchange.publish.side_effect = ConnectionError("broker down")
        await self.job_manager._release_waiting_jobs()
        self.mock_exchange.publish.side_effect = None
        self.mock_exchange.publish.reset_mock()
        await self.job_manager._release_waiting_jobs()
        self.mock_exchange.publish.assert_awaited_once()

    async def test_answers_stay_in_the_queue_when_they_cannot_be_saved(self) -> None:
        self.repository.record_answers = AsyncMock(side_effect=OSError("db down"))
        self.rabbitmq_config.retry_delay_ms = 0
        message = self._build_message(QuestionAnswerEvent(job_id="job-99"))
        await self.job_manager._on_user_event_message(message)
        message.nack.assert_awaited_once_with(requeue=True)
        message.ack.assert_not_awaited()

    async def test_on_user_event_message_acks_invalid_payload(self) -> None:
        message = MagicMock()
        message.body = b"{invalid-json"
        message.ack = AsyncMock()

        await self.job_manager._on_user_event_message(message)
        message.ack.assert_called_once()

    def _job_message(self, job_id: str, store_id: str) -> MagicMock:
        job = Job(
            job_id=job_id,
            store_id=store_id,
            type=JobType.WEB_BUILDER_STORE_DEVELOP,
            payload=JobPayload(prompt="Update store"),
        )
        message = MagicMock()
        message.body = job.model_dump_json().encode("utf-8")
        message.ack = AsyncMock()
        return message

    async def test_workspace_removed_after_success_and_failure(self) -> None:
        for should_fail in (False, True):
            with self.subTest(should_fail=should_fail):
                executor = AsyncMock()
                self.job_manager.command_executor = executor
                self.worker.should_fail = should_fail

                await self.job_manager._process_message(
                    self._job_message("job-clean", "store-clean")
                )

                executor.remove_store_workspace.assert_awaited_once_with("store-clean")

    async def test_workspace_removed_when_job_is_cancelled(self) -> None:
        executor = AsyncMock()
        self.job_manager.command_executor = executor
        started = asyncio.Event()

        async def hang(_: Job) -> None:
            started.set()
            await asyncio.Event().wait()

        self.worker.execute = hang  # type: ignore[method-assign]
        message = self._job_message("job-cancel", "store-cancel")
        task = asyncio.create_task(self.job_manager._process_message(message))
        await started.wait()
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task

        executor.remove_store_workspace.assert_awaited_once_with("store-cancel")
        message.ack.assert_not_called()

    async def test_cleanup_failure_does_not_fail_job(self) -> None:
        executor = AsyncMock()
        executor.remove_store_workspace.side_effect = RuntimeError("docker down")
        self.job_manager.command_executor = executor
        message = self._job_message("job-ok", "store-ok")

        await self.job_manager._process_message(message)

        message.ack.assert_called_once()
        self.mock_exchange.publish.assert_not_called()

    async def test_only_jobs_of_same_store_wait_for_each_other(self) -> None:
        events: list[str] = []
        release = asyncio.Event()
        other_done = asyncio.Event()
        executor = AsyncMock()

        async def remove(store_id: str) -> None:
            events.append(f"clean {store_id}")

        async def work(job: Job) -> None:
            events.append(f"start {job.job_id}")
            if job.job_id == "a1":
                await release.wait()
            if job.job_id == "b1":
                other_done.set()

        executor.remove_store_workspace.side_effect = remove
        self.job_manager.command_executor = executor
        self.worker.execute = work  # type: ignore[method-assign]

        tasks = [
            asyncio.create_task(
                self.job_manager._process_message(self._job_message(job_id, store_id))
            )
            for job_id, store_id in (("a1", "a"), ("a2", "store-a"), ("b1", "b"))
        ]
        await asyncio.wait_for(other_done.wait(), timeout=2)
        self.assertNotIn("start a2", events)
        release.set()
        await asyncio.gather(*tasks)

        self.assertLess(events.index("clean a"), events.index("start a2"))


if __name__ == "__main__":
    unittest.main()
