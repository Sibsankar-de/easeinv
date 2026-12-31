from abc import ABC, abstractmethod
from collections.abc import Collection, Sequence
from typing import Any

from pydantic import BaseModel, Field

from src.tools.enums import ToolName


MAX_TOOL_RESULT_CHARS = 30_000


class FileRange(BaseModel):
    """Lines of a file that a tool result shows. `last` is below `first` when it shows none."""

    path: str
    first: int
    last: int
    total: int


class ToolCallResult(BaseModel):
    result: Any
    file_ranges: list[FileRange] = Field(default_factory=list)


class BaseTool(ABC):
    name: ToolName | str
    description: str

    @abstractmethod
    async def __call__(self, *args: Any, **kwargs: Any) -> ToolCallResult: ...


def select_tools(tools: Sequence[Any] | None, names: Collection[str]) -> list[Any]:
    return [tool for tool in tools or [] if tool.name in names]
