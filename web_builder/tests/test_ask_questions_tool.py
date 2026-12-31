import unittest
from datetime import datetime, timedelta, timezone
from typing import Any

from src.agent_manager.schemas import QuestionItem
from src.schemas.job import Job, JobPausedError, JobType, QuestionnaireRecord
from src.tools.ask_questions import AskQuestionsTool

_QUESTIONS = [
    QuestionItem(question_id="theme", question="Which theme?", options=["Modern", "Bold"]),
    QuestionItem(question_id="layout", question="Which layout?", options=["Split", "Wide"]),
]


def _build_tool(
    answers: list[dict[str, Any]] | None = None, seconds_left: float = 60
) -> AskQuestionsTool:
    async def open_questionnaire(questions: list[QuestionItem]) -> QuestionnaireRecord:
        return QuestionnaireRecord(
            job_id="job-1",
            questionnaire_id="q-1",
            job=Job(job_id="job-1", store_id="s", type=JobType.WEB_BUILDER_STORE_DEVELOP),
            questions=[question.model_dump() for question in questions],
            answers=answers,
            expires_at=datetime.now(timezone.utc) + timedelta(seconds=seconds_left),
        )

    return AskQuestionsTool(open_questionnaire=open_questionnaire)


class TestAskQuestionsTool(unittest.IsolatedAsyncioTestCase):
    async def test_pauses_the_job_while_the_questions_are_open(self) -> None:
        with self.assertRaises(JobPausedError) as raised:
            await _build_tool()(questions=_QUESTIONS)
        self.assertEqual(raised.exception.questionnaire.questionnaire_id, "q-1")

    async def test_returns_answers_and_recommends_for_unanswered_questions(self) -> None:
        tool = _build_tool([{"question_id": "theme", "answer": "Custom Neon"}])
        result = (await tool(questions=_QUESTIONS)).result
        self.assertFalse(result["timed_out"])
        self.assertEqual(
            [(a["selected_answer"], a["source"]) for a in result["answers"]],
            [("Custom Neon", "user"), ("Split", "recommended_default")],
        )

    async def test_uses_recommended_options_after_the_wait(self) -> None:
        result = (await _build_tool(seconds_left=0)(questions=_QUESTIONS)).result
        self.assertTrue(result["timed_out"])
        self.assertEqual(
            [(a["selected_answer"], a["source"]) for a in result["answers"]],
            [("Modern", "recommended_timeout"), ("Split", "recommended_timeout")],
        )

    async def test_enforces_single_batch_per_session(self) -> None:
        tool = AskQuestionsTool()
        first = await tool(questions=_QUESTIONS)
        self.assertEqual(first.result["answers"][0]["selected_answer"], "Modern")
        self.assertIn("error", (await tool(questions=_QUESTIONS)).result)


if __name__ == "__main__":
    unittest.main()
