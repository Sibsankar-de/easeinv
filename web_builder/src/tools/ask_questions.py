from collections.abc import Awaitable, Callable
from typing import Any

from src.agent_manager.schemas import QuestionAnswerEvent, QuestionItem
from src.services.user_interaction import UserInteractionManager
from src.tools.base import BaseTool, ToolCallResult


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
        interaction_manager: UserInteractionManager | None = None,
        timeout_seconds: float = 43200.0,
        job_id: str | None = None,
        emit_questionnaire: (
            Callable[[list[QuestionItem], float], Awaitable[None]] | None
        ) = None,
    ) -> None:
        self._interaction_manager = interaction_manager
        self._timeout_seconds = timeout_seconds
        self._job_id = job_id
        self._emit_questionnaire = emit_questionnaire
        self._asked = False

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

        self._asked = True

        if self._interaction_manager is None or self._job_id is None:
            return ToolCallResult(
                result=self._build_response(
                    questions=normalized,
                    answer_event=None,
                    timed_out=False,
                    default_source="recommended_default",
                )
            )

        self._interaction_manager.register_waiter(self._job_id)
        if self._emit_questionnaire is not None:
            await self._emit_questionnaire(normalized, self._timeout_seconds)

        answer_event = await self._interaction_manager.wait_for_answer(
            job_id=self._job_id,
            timeout_seconds=self._timeout_seconds,
        )
        return ToolCallResult(
            result=self._build_response(
                questions=normalized,
                answer_event=answer_event,
                timed_out=answer_event is None,
                default_source=(
                    "recommended_timeout"
                    if answer_event is None
                    else "recommended_default"
                ),
            )
        )

    @staticmethod
    def _build_response(
        questions: list[QuestionItem],
        answer_event: QuestionAnswerEvent | None,
        timed_out: bool,
        default_source: str,
    ) -> dict[str, Any]:
        answer_map: dict[str, str] = {}
        if answer_event is not None:
            for item in answer_event.answers:
                if item.answer.strip():
                    answer_map[item.question_id] = item.answer.strip()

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
            "timed_out": timed_out,
            "answers": resolved_answers,
        }
