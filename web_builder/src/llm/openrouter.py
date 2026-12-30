import asyncio
import json
from collections.abc import Sequence
from typing import TYPE_CHECKING, Any, TypeVar
from uuid import uuid4

from langchain_core.callbacks import AsyncCallbackHandler
from langchain_core.messages import (
    AIMessage,
    BaseMessage,
    HumanMessage,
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

if TYPE_CHECKING:
    from src.agent_manager.tracking import RunTracker
from src.settings import Settings, settings
from src.tools.base import BaseTool, ToolCallResult
from src.tools.command_base import reset_current_store_id, set_current_store_id
from src.utils.logger import get_logger

logger = get_logger(__name__)

T = TypeVar("T")


class LLMLoopError(Exception):
    pass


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
        return json.dumps(value, ensure_ascii=False, default=str)
    return str(value)


class TokenUsageCallback(AsyncCallbackHandler):
    """Reads usage from the raw response, which structured output calls do not return."""

    async def on_llm_end(self, response: LLMResult, **kwargs: Any) -> None:
        tracker = get_current_run_tracker()
        if tracker is None:
            return
        for generations in response.generations:
            for generation in generations:
                if not isinstance(generation, ChatGeneration):
                    continue
                usage = getattr(generation.message, "usage_metadata", None)
                if usage:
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
        return ChatOpenRouter(
            model=self._settings.OPENROUTER_MODEL,
            openrouter_api_key=self._settings.OPENROUTER_API_KEY,
            callbacks=[TokenUsageCallback()],
        )

    async def _generate_structured(
        self, messages: list[BaseMessage], output_schema: type[T]
    ) -> T:
        model = self.get_chat_model().with_structured_output(
            output_schema, method="json_schema", strict=True
        )
        return await model.ainvoke(messages)

    async def invoke_loop(
        self,
        messages: list[BaseMessage],
        tools: Sequence[Any] | None = None,
        output_schema: type[T] | None = None,
        max_iterations: int = 40,
        store_id: str | None = None,
    ) -> T | AIMessage | str:
        agent_run_id = str(uuid4())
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
                messages=messages,
                tools=tools,
                output_schema=output_schema,
                max_iterations=max_iterations,
                store_id=store_id,
            )
            if tracker is not None:
                tracker.complete_agent_run(agent_run_id)
            else:
                agent_run.status = TaskStatus.COMPLETED
            logger.info(f"Completed agent run {agent_run_id}")
            return result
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

        token = set_current_store_id(store_id) if store_id is not None else None
        try:
            current_messages = list(messages)
            for _ in range(max_iterations):
                response: AIMessage = await chat_model.ainvoke(current_messages)
                current_messages.append(response)

                if response.tool_calls:
                    for tc in response.tool_calls:
                        tool_id = tc.get("id", "")
                        out_str = await self._execute_tracked_tool_call(
                            agent_run=agent_run,
                            tracker=tracker,
                            tool_map=tool_map,
                            tool_call=tc,
                        )
                        current_messages.append(
                            ToolMessage(content=out_str, tool_call_id=tool_id)
                        )
                else:
                    if output_schema is None:
                        return response
                    # A separate call, because models skip the tools when they are
                    # sent together with an output schema.
                    current_messages.append(
                        HumanMessage(content="Return the final structured output now.")
                    )
                    return await self._generate_structured(
                        current_messages, output_schema
                    )

            raise LLMLoopError(
                f"LLM loop exceeded maximum iterations ({max_iterations}) without concluding."
            )
        finally:
            if token is not None:
                reset_current_store_id(token)

    async def _execute_tracked_tool_call(
        self,
        agent_run: AgentRunRecord,
        tracker: "RunTracker | None",
        tool_map: dict[str, LCBaseTool],
        tool_call: ToolCall,
    ) -> str:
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
            return out_str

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
            return _to_result_text(result)
        except Exception as error:
            out_str = f"Error executing tool '{tool_name}': {error}"
            await self._mark_action_failed(tracker, action, out_str)
            return out_str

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
