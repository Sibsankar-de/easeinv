import asyncio
import unittest

from src.agent_manager.schemas import QuestionAnswerEvent, QuestionAnswerItem
from src.services.user_interaction import UserInteractionManager


class TestUserInteractionManager(unittest.IsolatedAsyncioTestCase):
    async def test_register_and_resolve_answer(self) -> None:
        manager = UserInteractionManager()
        manager.register_waiter("job-1")

        async def send_answer() -> None:
            await asyncio.sleep(0.01)
            event = QuestionAnswerEvent(
                job_id="job-1",
                answers=[QuestionAnswerItem(question_id="q1", answer="Minimalist")],
            )
            resolved = manager.resolve_answer(event)
            self.assertTrue(resolved)

        sender_task = asyncio.create_task(send_answer())
        result = await manager.wait_for_answer("job-1", timeout_seconds=1.0)
        await sender_task

        self.assertIsNotNone(result)
        assert result is not None
        self.assertEqual(result.job_id, "job-1")
        self.assertEqual(result.answers[0].answer, "Minimalist")

    async def test_wait_for_answer_times_out(self) -> None:
        manager = UserInteractionManager()
        manager.register_waiter("job-timeout")

        result = await manager.wait_for_answer("job-timeout", timeout_seconds=0.02)
        self.assertIsNone(result)
        self.assertNotIn("job-timeout", manager._pending)

    async def test_resolve_unknown_job_returns_false(self) -> None:
        manager = UserInteractionManager()
        event = QuestionAnswerEvent(job_id="unknown-job", answers=[])
        self.assertFalse(manager.resolve_answer(event))

    async def test_cancel_waiter_removes_pending(self) -> None:
        manager = UserInteractionManager()
        future = manager.register_waiter("job-cancel")
        manager.cancel_waiter("job-cancel")
        self.assertTrue(future.cancelled())
        self.assertNotIn("job-cancel", manager._pending)


if __name__ == "__main__":
    unittest.main()
