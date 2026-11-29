import asyncio
from collections.abc import Sequence
from typing import Any, TypeVar

from langchain_core.messages import AIMessage, BaseMessage, ToolMessage
from langchain_core.tools import BaseTool as LCBaseTool, StructuredTool
from langchain_openrouter import ChatOpenRouter

from src.settings import Settings, settings
from src.tools.base import BaseTool
from src.tools.command_base import reset_current_store_id, set_current_store_id
from src.utils.logger import get_logger
from src.utils.parser import parse_output_schema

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


class OpenRouterLLM:
    def __init__(self, app_settings: Settings = settings) -> None:
        self._settings = app_settings

    def get_chat_model(self) -> ChatOpenRouter:
        return ChatOpenRouter(
            model=self._settings.OPENROUTER_MODEL,
            openrouter_api_key=self._settings.OPENROUTER_API_KEY,
        )

    async def invoke_loop(
        self,
        messages: list[BaseMessage],
        tools: Sequence[Any] | None = None,
        output_schema: type[T] | None = None,
        max_iterations: int = 10,
        store_id: str | None = None,
    ) -> T | AIMessage | str:
        if not tools:
            if output_schema is not None:
                model = self.get_chat_model().with_structured_output(
                    output_schema, method="json_schema"
                )
                return await model.ainvoke(messages)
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
                        tool_name = tc.get("name", "")
                        tool_args = tc.get("args") or {}
                        tool_id = tc.get("id", "")
                        if tool_name not in tool_map:
                            out_str = f"Error: Tool '{tool_name}' not found."
                        else:
                            try:
                                result = await _execute_tool(
                                    tool_map[tool_name], tool_args
                                )
                                out_str = str(result)
                            except Exception as error:
                                out_str = f"Error executing tool '{tool_name}': {error}"
                        current_messages.append(
                            ToolMessage(content=out_str, tool_call_id=tool_id)
                        )
                else:
                    if output_schema is not None:
                        try:
                            content_str = (
                                response.content
                                if isinstance(response.content, str)
                                else str(response.content)
                            )
                            return parse_output_schema(content_str, output_schema)
                        except Exception:
                            structured_model = (
                                self.get_chat_model().with_structured_output(
                                    output_schema, method="json_schema"
                                )
                            )
                            return await structured_model.ainvoke(current_messages)
                    return response

            raise LLMLoopError(
                f"LLM loop exceeded maximum iterations ({max_iterations}) without concluding."
            )
        finally:
            if token is not None:
                reset_current_store_id(token)


def get_openrouter_llm(app_settings: Settings = settings) -> OpenRouterLLM:
    return OpenRouterLLM(app_settings=app_settings)
