import asyncio
import json
import unittest

from src.agent_manager.event_streamer import EventStreamer
from src.agent_manager.schemas import (
    EventType,
    QuestionAnswerEvent,
    QuestionAnswerItem,
    QuestionItem,
)
from src.agent_manager.tracking import RunTracker
from src.services.user_interaction import UserInteractionManager
from src.tools.ask_questions import AskQuestionsTool


class _InMemoryPublisher:
    def __init__(self) -> None:
        self.published: list[tuple[str, dict[str, object]]] = []

    async def publish(self, queue_name: str, payload: str) -> None:
        self.published.append((queue_name, json.loads(payload)))


class TestAskQuestionsTool(unittest.IsolatedAsyncioTestCase):
    async def test_emits_questionnaire_and_returns_user_answers_and_custom_text(
        self,
    ) -> None:
        publisher = _InMemoryPublisher()
        streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")
        tracker = RunTracker(job_id="job-q1", store_id="store-1", event_streamer=streamer)
        interaction_manager = UserInteractionManager()
        tool = AskQuestionsTool(
            interaction_manager=interaction_manager,
            timeout_seconds=1.0,
            job_id=tracker.job_id,
            emit_questionnaire=tracker.emit_questionnaire_event,
        )

        questions = [
            QuestionItem(
                question_id="theme",
                question="Which visual theme do you prefer?",
                options=["Modern Minimal", "Bold Editorial", "Warm Organic"],
            ),
            QuestionItem(
                question_id="layout",
                question="What hero layout should we use?",
                options=["Split Banner", "Full-Width Carousel"],
            ),
        ]

        async def simulate_user_reply() -> None:
            while not publisher.published:
                await asyncio.sleep(0.01)
            interaction_manager.resolve_answer(
                QuestionAnswerEvent(
                    job_id="job-q1",
                    answers=[
                        QuestionAnswerItem(question_id="theme", answer="Custom Neon"),
                        QuestionAnswerItem(
                            question_id="layout", answer="Full-Width Carousel"
                        ),
                    ],
                )
            )

        reply_task = asyncio.create_task(simulate_user_reply())
        tool_result = await tool(questions=questions)
        await reply_task

        self.assertEqual(len(publisher.published), 1)
        queue_name, event_payload = publisher.published[0]
        self.assertEqual(queue_name, "event-stream-queue")
        self.assertEqual(event_payload["event_type"], EventType.QUESTIONNAIRE_EVENT)
        self.assertEqual(event_payload["job_id"], "job-q1")
        self.assertEqual(event_payload["timeout_seconds"], 1.0)

        self.assertFalse(tool_result.result["timed_out"])
        answers = tool_result.result["answers"]
        self.assertEqual(answers[0]["selected_answer"], "Custom Neon")
        self.assertEqual(answers[0]["source"], "user")
        self.assertEqual(answers[1]["selected_answer"], "Full-Width Carousel")
        self.assertEqual(answers[1]["source"], "user")

    async def test_timeout_falls_back_to_recommended_first_option(self) -> None:
        publisher = _InMemoryPublisher()
        streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")
        tracker = RunTracker(job_id="job-q2", store_id="store-1", event_streamer=streamer)
        interaction_manager = UserInteractionManager()
        tool = AskQuestionsTool(
            interaction_manager=interaction_manager,
            timeout_seconds=0.02,
            job_id=tracker.job_id,
            emit_questionnaire=tracker.emit_questionnaire_event,
        )

        questions = [
            QuestionItem(
                question_id="palette",
                question="Choose a color palette",
                options=["Monochrome (Recommended)", "Pastel", "Dark Mode"],
            )
        ]

        tool_result = await tool(questions=questions)

        self.assertTrue(tool_result.result["timed_out"])
        answers = tool_result.result["answers"]
        self.assertEqual(answers[0]["selected_answer"], "Monochrome (Recommended)")
        self.assertEqual(answers[0]["source"], "recommended_timeout")

    async def test_enforces_single_batch_per_session(self) -> None:
        tool = AskQuestionsTool(interaction_manager=None, timeout_seconds=1.0)
        questions = [
            QuestionItem(
                question_id="q1",
                question="Pick one",
                options=["Option A", "Option B"],
            )
        ]
        first = await tool(questions=questions)
        self.assertEqual(first.result["answers"][0]["selected_answer"], "Option A")

        second = await tool(questions=questions)
        self.assertIn("error", second.result)


if __name__ == "__main__":
    unittest.main()
