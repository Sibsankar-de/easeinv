import json
import unittest
from unittest.mock import AsyncMock, MagicMock

from src.config.rabbitmq import RabbitMQConfig
from src.schemas.job import Job, JobType, PreviewJobPayload
from src.services.job_manager import JobManager
from src.services.preview_manager import PreviewManager


def build_job(
    job_id: str = "job-1",
    retry_count: int = 0,
    job_type: JobType = JobType.WEB_STORE_PREVIEW,
) -> Job:
    return Job(
        job_id=job_id,
        store_id="1",
        type=job_type,
        retry_count=retry_count,
        payload=PreviewJobPayload(store_key="store_ab12cd34"),
    )


class TestJobManager(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.preview_manager = AsyncMock(spec=PreviewManager)
        self.preview_manager.restore_previews.return_value = ["store_00000000"]
        self.preview_manager.start_preview.return_value = "http://preview"

        self.channel = MagicMock()
        self.channel.set_qos = AsyncMock()
        self.channel.declare_queue = AsyncMock()
        self.channel.default_exchange.publish = AsyncMock()

        config = RabbitMQConfig("amqp://localhost", "jobs", "events", 5000)
        config.connect = AsyncMock()
        config.get_channel = AsyncMock(return_value=self.channel)
        self.job_manager = JobManager(config, self.preview_manager)
        await self.job_manager.start()

    def published(self) -> list[tuple[str, dict]]:
        return [
            (call.kwargs["routing_key"], json.loads(call.args[0].body))
            for call in self.channel.default_exchange.publish.await_args_list
        ]

    async def process(self, body: bytes) -> list[tuple[str, dict]]:
        self.channel.default_exchange.publish.reset_mock()
        message = MagicMock(body=body, ack=AsyncMock())
        await self.job_manager._process_message(message)
        message.ack.assert_awaited_once_with()
        return self.published()

    async def test_start_reports_running_previews(self) -> None:
        self.assertEqual(
            self.published(),
            [
                (
                    "events",
                    {
                        "event_type": "preview_sync_event",
                        "running_store_keys": ["store_00000000"],
                    },
                )
            ],
        )

    async def test_completed_job_reports_the_url(self) -> None:
        published = await self.process(build_job().model_dump_json().encode())

        self.preview_manager.start_preview.assert_awaited_once_with(
            "1", "store_ab12cd34"
        )
        self.assertEqual(
            published,
            [
                (
                    "events",
                    {
                        "event_type": "preview_running_event",
                        "job_id": "job-1",
                        "url": "http://preview",
                    },
                )
            ],
        )

    async def test_stop_job_stops_the_preview(self) -> None:
        job = build_job(job_type=JobType.WEB_STORE_PREVIEW_STOP)

        published = await self.process(job.model_dump_json().encode())

        self.preview_manager.stop_preview.assert_awaited_once_with("store_ab12cd34")
        self.assertEqual(published, [])

    async def test_failed_job_is_retried_without_reporting(self) -> None:
        self.preview_manager.start_preview.side_effect = RuntimeError("boom")

        [(queue, body)] = await self.process(build_job().model_dump_json().encode())

        self.assertEqual(queue, "jobs_retry")
        self.assertEqual(body["retry_count"], 1)

    async def test_last_failure_moves_to_dlq_and_is_reported(self) -> None:
        self.preview_manager.start_preview.side_effect = RuntimeError("boom")
        job = build_job(retry_count=2)

        published = await self.process(job.model_dump_json().encode())

        self.assertEqual([queue for queue, _ in published], ["jobs_dlq", "events"])
        self.assertEqual(
            published[1][1],
            {"event_type": "preview_failed_event", "job_id": "job-1", "error": "boom"},
        )

    async def test_retry_is_skipped_when_a_newer_job_exists(self) -> None:
        await self.process(build_job("job-2").model_dump_json().encode())
        self.preview_manager.start_preview.reset_mock()

        published = await self.process(
            build_job("job-1", retry_count=1).model_dump_json().encode()
        )

        self.assertEqual(published, [])
        self.preview_manager.start_preview.assert_not_awaited()

    async def test_invalid_job_moves_to_dlq(self) -> None:
        [(queue, _)] = await self.process(b'{"type": "UNKNOWN"}')

        self.assertEqual(queue, "jobs_dlq")


if __name__ == "__main__":
    unittest.main()
