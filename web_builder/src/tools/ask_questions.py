from collections.abc import Awaitable, Callable
from typing import Any

from src.agent_manager.schemas import QuestionAnswerItem, QuestionItem
from src.schemas.job import JobPausedError, QuestionnaireRecord
from src.tools.base import BaseTool, ToolCallResult

OpenQuestionnaire = Callable[[list[QuestionItem]], Awaitable[QuestionnaireRecord]]


class AskQuestionsTool(BaseTool):
    name: str = "ask_questions"
    description: str = (
        "Ask the shop owner, who is not technical, one to three design questions all at "
        "once before creating the workflow plan. Use it when a broad request leaves open a "
        "major preference that would clearly change the result, when the request "
        "contradicts itself or the current design, or when it needs a fact only the owner "
        "knows. Decide minor details yourself. Use plain language. Never ask about or mention technical or internal "
        "system details in questions or options; decide those yourself. "
        "May only be called once per planning session. Each question must include options "
        "where options[0] is the recommended default answer. The user can select an option "
        "or provide a custom answer. If the user does not respond before timeout, the "
        "recommended option (options[0]) is selected automatically."
    )

    def __init__(
        self,
        open_questionnaire: OpenQuestionnaire | None = None,
        already_asked: bool = False,
    ) -> None:
        self._open_questionnaire = open_questionnaire
        self._asked = already_asked

    async def __call__(self, questions: list[QuestionItem]) -> ToolCallResult:
        if self._asked:
            return ToolCallResult(
                result={
                    "error": "Questions were already asked in this planning session. Proceed with creating the workflow plan using the previously received answers."
                }
            )

        normalized = [
            q if isinstance(q, QuestionItem) else QuestionItem.model_validate(q)
            for q in questions
        ]
        if not normalized:
            return ToolCallResult(
                result={"error": "At least one question must be provided."}
            )

        if self._open_questionnaire is None:
            self._asked = True
            return ToolCallResult(
                result=self._build_response(normalized, None, "recommended_default")
            )

        record = await self._open_questionnaire(normalized)
        is_expired = record.seconds_left <= 0
        if record.answers is None and not is_expired:
            raise JobPausedError(record)

        self._asked = True
        return ToolCallResult(
            result=self._build_response(
                questions=[QuestionItem.model_validate(q) for q in record.questions],
                answers=record.answers,
                default_source=(
                    "recommended_timeout"
                    if record.answers is None
                    else "recommended_default"
                ),
            )
        )

    @staticmethod
    def _build_response(
        questions: list[QuestionItem],
        answers: list[dict[str, Any]] | None,
        default_source: str,
    ) -> dict[str, Any]:
        answer_map: dict[str, str] = {}
        for item in answers or []:
            answer = QuestionAnswerItem.model_validate(item)
            if answer.answer.strip():
                answer_map[answer.question_id] = answer.answer.strip()

        resolved_answers: list[dict[str, str]] = []
        for question in questions:
            user_answer = answer_map.get(question.question_id)
            if user_answer is not None:
                selected = user_answer
                source = "user"
            else:
                selected = question.options[0]
                source = default_source

            resolved_answers.append(
                {
                    "question_id": question.question_id,
                    "question": question.question,
                    "selected_answer": selected,
                    "source": source,
                }
            )

        return {
            "timed_out": default_source == "recommended_timeout",
            "answers": resolved_answers,
        }
