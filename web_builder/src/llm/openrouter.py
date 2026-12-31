import asyncio
import json
from collections.abc import Sequence
from typing import TYPE_CHECKING, Any, NamedTuple, TypeVar
from uuid import uuid4

from langchain_core.callbacks import AsyncCallbackHandler
from langchain_core.messages import (
    AIMessage,
    BaseMessage,
    HumanMessage,
    InvalidToolCall,
    ToolCall,
    ToolMessage,
)
from langchain_core.outputs import ChatGeneration, LLMResult
from langchain_core.tools import BaseTool as LCBaseTool, StructuredTool
from langchain_openrouter import ChatOpenRouter

from src.agent_manager.schemas import (
    ActionRecord,
    ActionState,
    AgentRunRecord,
    TaskStatus,
)
from src.agent_manager.tracking import (
    build_action_title,
    get_current_run_tracker,
    get_current_stage,
    get_current_task_id,
)

from src.llm.agent_session import AgentSession, get_current_agent_session
from src.llm.context_compactor import compact_tool_results
from src.llm.file_coverage import find_unsafe_overwrite
from src.llm.tool_call_guard import ToolCallGuard

if TYPE_CHECKING:
    from src.agent_manager.tracking import RunTracker
from src.schemas.job import JobPausedError
from src.settings import Settings, settings
from src.tools.base import (
    MAX_TOOL_RESULT_CHARS,
    BaseTool,
    FileRange,
    ToolCallResult,
)
from src.tools.command_base import reset_current_store_id, set_current_store_id
from src.utils.logger import get_logger

logger = get_logger(__name__)

T = TypeVar("T")

_FINAL_OUTPUT_REQUEST = "Return the final structured output now."
_FORCED_OUTPUT_REQUEST = (
    "You cannot use more tools. Return the final structured output now, based on the work "
    "done so far, and state plainly anything that is left undone."
)


class LLMLoopError(Exception):
    pass


class ToolOutcome(NamedTuple):
    text: str
    succeeded: bool
    file_ranges: list[FileRange] = []


def _to_langchain_tool(tool: Any) -> LCBaseTool:
    if isinstance(tool, LCBaseTool):
        return tool
    if isinstance(tool, BaseTool):
        name = tool.name.value if hasattr(tool.name, "value") else str(tool.name)
        return StructuredTool.from_function(
            coroutine=tool.__call__,
            name=name,
            description=tool.description,
        )
    if callable(tool):
        return StructuredTool.from_function(
            coroutine=tool if asyncio.iscoroutinefunction(tool) else None,
            func=tool if not asyncio.iscoroutinefunction(tool) else None,
        )
    raise ValueError(f"Unsupported tool object: {type(tool)}")


async def _execute_tool(tool: LCBaseTool | BaseTool | Any, args: dict[str, Any]) -> Any:
    if isinstance(tool, BaseTool):
        return await tool(**args)
    if hasattr(tool, "ainvoke"):
        return await tool.ainvoke(args)
    if hasattr(tool, "invoke"):
        return tool.invoke(args)
    if callable(tool):
        res = tool(**args)
        if asyncio.iscoroutine(res):
            return await res
        return res
    raise ValueError(f"Cannot execute tool: {type(tool)}")


def _to_result_text(result: Any) -> str:
    value = result.result if isinstance(result, ToolCallResult) else result
    if isinstance(value, dict | list):
        text = json.dumps(value, ensure_ascii=False, default=str)
    else:
        text = str(value)
    if len(text) <= MAX_TOOL_RESULT_CHARS:
        return text
    return (
        f"{text[:MAX_TOOL_RESULT_CHARS]}\n[Cut off: showing {MAX_TOOL_RESULT_CHARS} of "
        f"{len(text)} characters. Narrow the call, for example with a line range, to see "
        "another part.]"
    )


def _count_steps(messages: Sequence[BaseMessage]) -> int:
    return sum(isinstance(message, AIMessage) for message in messages)


def _has_concluded(messages: Sequence[BaseMessage]) -> bool:
    last = messages[-1]
    return isinstance(last, AIMessage) and not (
        last.tool_calls or last.invalid_tool_calls
    )


def _count_results(messages: Sequence[BaseMessage]) -> int:
    """Counts the tool results that follow the latest response of the model."""
    count = 0
    for message in reversed(messages):
        if isinstance(message, AIMessage):
            break
        count += isinstance(message, ToolMessage)
    return count


def _find_unfinished_step(messages: Sequence[BaseMessage]) -> AIMessage | None:
    """Returns the latest response if it was interrupted before all its calls had a result."""
    response = next((m for m in reversed(messages) if isinstance(m, AIMessage)), None)
    if response is None:
        return None
    calls = len(response.tool_calls) + len(response.invalid_tool_calls)
    return response if _count_results(messages) < calls else None


def _reject_invalid_call(call: InvalidToolCall) -> ToolMessage:
    return ToolMessage(
        content="Error: The arguments are not valid JSON. Send the call again.",
        tool_call_id=call.get("id") or "",
        name=call.get("name") or "",
    )


class TokenUsageCallback(AsyncCallbackHandler):
    """Reads usage from the raw response, which structured output calls do not return."""

    async def on_llm_end(self, response: LLMResult, **kwargs: Any) -> None:
        tracker = get_current_run_tracker()
        session = get_current_agent_session()
        for generations in response.generations:
            for generation in generations:
                if not isinstance(generation, ChatGeneration):
                    continue
                usage = getattr(generation.message, "usage_metadata", None)
                if not usage:
                    continue
                if session is not None:
                    session.input_tokens += usage["input_tokens"]
                    session.output_tokens += usage["output_tokens"]
                    session.cached_tokens += usage.get("input_token_details", {}).get(
                        "cache_read", 0
                    )
                if tracker is not None:
                    await tracker.emit_usage_event(
                        input_tokens=usage["input_tokens"],
                        output_tokens=usage["output_tokens"],
                        total_tokens=usage["total_tokens"],
                    )


class OpenRouterLLM:
    def __init__(self, app_settings: Settings = settings) -> None:
        self._settings = app_settings
        self.last_run: AgentRunRecord | None = None

    def get_chat_model(self) -> ChatOpenRouter:
        session = get_current_agent_session()
        return ChatOpenRouter(
            model=self._settings.OPENROUTER_MODEL,
            openrouter_api_key=self._settings.OPENROUTER_API_KEY,
            callbacks=[TokenUsageCallback()],
            # Keeps the calls of a stage on one provider, so that its prompt cache is used.
            session_id=session.session_id if session is not None else None,
        )

    async def _generate_structured(
        self, messages: list[BaseMessage], output_schema: type[T]
    ) -> T:
        model = self.get_chat_model().with_structured_output(
            output_schema, method="json_schema", strict=True
        )
        result = await model.ainvoke(messages)
        if not isinstance(result, output_schema):
            raise LLMLoopError(
                f"LLM returned no valid {output_schema.__name__}: {type(result).__name__}"
            )
        return result

    async def invoke_loop(
        self,
        messages: list[BaseMessage],
        tools: Sequence[Any] | None = None,
        output_schema: type[T] | None = None,
        max_iterations: int | None = None,
        store_id: str | None = None,
    ) -> T | AIMessage | str:
        """
        Runs the tool loop until the model finishes. It continues the conversation of the
        current AgentSession when there is one, and `messages` is then ignored.
        """
        agent_run_id = str(uuid4())
        session = get_current_agent_session() or AgentSession(session_id=agent_run_id)
        if not session.messages:
            session.messages.extend(messages)
        tracker = get_current_run_tracker()
        stage = get_current_stage()
        task_id = get_current_task_id()

        if tracker is not None:
            agent_run = tracker.start_agent_run(
                stage=stage,
                task_id=task_id,
                agent_run_id=agent_run_id,
            )
        else:
            agent_run = AgentRunRecord(
                agent_run_id=agent_run_id,
                task_id=task_id,
                stage=stage,
                status=TaskStatus.RUNNING,
            )
        self.last_run = agent_run
        logger.info(
            f"Starting agent run {agent_run_id} "
            f"(job_run={agent_run.job_run_id}, task={task_id}, stage={stage or 'default'})"
        )

        try:
            result = await self._run_loop(
                agent_run=agent_run,
                tracker=tracker,
                messages=session.messages,
                tools=tools,
                output_schema=output_schema,
                max_iterations=(
                    max_iterations
                    if max_iterations is not None
                    else self._settings.AGENT_MAX_ITERATIONS
                ),
                store_id=store_id,
            )
            if tracker is not None:
                tracker.complete_agent_run(agent_run_id)
            else:
                agent_run.status = TaskStatus.COMPLETED
            logger.info(
                f"Completed agent run {agent_run_id} (stage={stage or 'default'}): "
                f"{_count_steps(session.messages)} step(s), "
                f"{session.input_tokens} input tokens ({session.cached_tokens} cached), "
                f"{session.output_tokens} output tokens"
            )
            return result
        except JobPausedError:
            logger.info(f"Paused agent run {agent_run_id}")
            raise
        except Exception as error:
            if tracker is not None:
                tracker.fail_agent_run(agent_run_id)
            else:
                agent_run.status = TaskStatus.FAILED
            logger.warning(f"Failed agent run {agent_run_id}: {error}")
            raise

    async def _run_loop(
        self,
        agent_run: AgentRunRecord,
        tracker: "RunTracker | None",
        messages: list[BaseMessage],
        tools: Sequence[Any] | None,
        output_schema: type[T] | None,
        max_iterations: int,
        store_id: str | None,
    ) -> T | AIMessage | str:
        if not tools:
            if output_schema is not None:
                return await self._generate_structured(messages, output_schema)
            chat_model = self.get_chat_model()
            return await chat_model.ainvoke(messages)

        adapted_tools = [_to_langchain_tool(t) for t in tools]
        tool_map = {t.name: t for t in adapted_tools}
        chat_model = self.get_chat_model().bind_tools(adapted_tools)

        guard = ToolCallGuard()
        output_request = _FINAL_OUTPUT_REQUEST
        # The model needs time to finish its edits before the limit ends the loop.
        wrap_up_steps = max(3, max_iterations // 8)

        token = set_current_store_id(store_id) if store_id is not None else None
        try:
            while not _has_concluded(messages):
                response = _find_unfinished_step(messages)
                if response is None:
                    is_at_limit = _count_steps(messages) >= max_iterations
                    if is_at_limit or guard.is_stuck:
                        logger.warning(
                            f"Ending agent run {agent_run.agent_run_id} early: "
                            f"{'step limit reached' if is_at_limit else 'repeated tool calls'}"
                        )
                        output_request = _FORCED_OUTPUT_REQUEST
                        break
                    if compact_tool_results(messages):
                        guard.forget_results()
                    response = await chat_model.ainvoke(messages)
                    messages.append(response)

                await self._run_tool_calls(
                    response, messages, agent_run, tracker, tool_map, guard
                )
                steps_left = max_iterations - _count_steps(messages)
                if steps_left == wrap_up_steps and not _has_concluded(messages):
                    messages.append(
                        HumanMessage(
                            content=f"Only {wrap_up_steps} steps are left. Finish the "
                            "essential work, leave the code in a working state, and conclude."
                        )
                    )
        finally:
            if token is not None:
                reset_current_store_id(token)

        if output_schema is not None:
            # A separate call, because models skip the tools when they are sent together
            # with an output schema.
            return await self._generate_structured(
                [*messages, HumanMessage(content=output_request)], output_schema
            )
        if not _has_concluded(messages):
            raise LLMLoopError(
                f"LLM loop ended after {_count_steps(messages)} step(s) without concluding."
            )
        return messages[-1]

    async def _run_tool_calls(
        self,
        response: AIMessage,
        messages: list[BaseMessage],
        agent_run: AgentRunRecord,
        tracker: "RunTracker | None",
        tool_map: dict[str, LCBaseTool],
        guard: ToolCallGuard,
    ) -> None:
        """Runs the calls of the step that have no result yet, adding each to `messages`."""
        finished_calls = _count_results(messages)
        skipped_calls = 0
        for tool_call in response.tool_calls[finished_calls:]:
            name = tool_call["name"]
            args = tool_call.get("args") or {}
            repeated = guard.check(name, args)
            unsafe = find_unsafe_overwrite(name, args, messages)
            if repeated is not None:
                outcome = ToolOutcome(repeated, False)
                skipped_calls += 1
                logger.info(
                    f"Skipped repeated tool call: {build_action_title(name, args)}"
                )
            elif unsafe is not None:
                outcome = ToolOutcome(unsafe, False)
                logger.info(f"Refused overwrite: {build_action_title(name, args)}")
                guard.record(name, args, succeeded=False)
            else:
                outcome = await self._execute_tracked_tool_call(
                    agent_run=agent_run,
                    tracker=tracker,
                    tool_map=tool_map,
                    tool_call=tool_call,
                )
                guard.record(name, args, outcome.succeeded)
            messages.append(
                ToolMessage(
                    content=outcome.text,
                    tool_call_id=tool_call.get("id") or "",
                    name=name,
                    # Saved with the message, but not sent to the model.
                    artifact=[item.model_dump() for item in outcome.file_ranges],
                )
            )
        messages.extend(
            _reject_invalid_call(call) for call in response.invalid_tool_calls
        )
        guard.finish_step(all_skipped=0 < skipped_calls == _count_results(messages))

    async def _execute_tracked_tool_call(
        self,
        agent_run: AgentRunRecord,
        tracker: "RunTracker | None",
        tool_map: dict[str, LCBaseTool],
        tool_call: ToolCall,
    ) -> ToolOutcome:
        tool_name = tool_call.get("name", "")
        tool_args = tool_call.get("args") or {}
        action_id = str(uuid4())

        if tracker is not None:
            action = tracker.start_action(
                agent_run_id=agent_run.agent_run_id,
                tool_name=tool_name,
                args=tool_args,
                action_id=action_id,
            )
            await tracker.emit_action_update(action.action_id)
        else:
            action = ActionRecord(
                action_id=action_id,
                agent_run_id=agent_run.agent_run_id,
                tool_name=tool_name,
                action_title=build_action_title(tool_name, tool_args),
                action_state=ActionState.RUNNING,
            )
            agent_run.actions.append(action)

        logger.info(
            f"Action [{action.action_id}] ({action.action_title}) "
            f"state={action.action_state} (agent_run={agent_run.agent_run_id})"
        )

        if tool_name not in tool_map:
            out_str = f"Error: Tool '{tool_name}' not found."
            await self._mark_action_failed(tracker, action, out_str)
            return ToolOutcome(out_str, False)

        try:
            result = await _execute_tool(tool_map[tool_name], tool_args)
            if tracker is not None:
                tracker.complete_action(action.action_id)
                await tracker.emit_action_update(action.action_id)
            else:
                action.action_state = ActionState.COMPLETED
            logger.info(
                f"Action [{action.action_id}] ({action.action_title}) "
                f"state={action.action_state}"
            )
            ranges = result.file_ranges if isinstance(result, ToolCallResult) else []
            return ToolOutcome(_to_result_text(result), True, ranges)
        except JobPausedError:
            raise
        except Exception as error:
            out_str = f"Error executing tool '{tool_name}': {error}"
            await self._mark_action_failed(tracker, action, out_str)
            return ToolOutcome(out_str, False)

    @staticmethod
    async def _mark_action_failed(
        tracker: "RunTracker | None",
        action: ActionRecord,
        error_msg: str,
    ) -> None:
        if tracker is not None:
            tracker.fail_action(action.action_id, error=error_msg)
            await tracker.emit_action_update(action.action_id)
        else:
            action.action_state = ActionState.FAILED
            action.error = error_msg
        logger.warning(
            f"Action [{action.action_id}] ({action.action_title}) "
            f"state={action.action_state}: {error_msg}"
        )


def get_openrouter_llm(app_settings: Settings = settings) -> OpenRouterLLM:
    return OpenRouterLLM(app_settings=app_settings)
