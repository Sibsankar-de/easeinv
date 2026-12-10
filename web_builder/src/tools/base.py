from abc import ABC, abstractmethod
from typing import Any

from pydantic import BaseModel

from src.tools.enums import ToolName


class ToolCallResult(BaseModel):
    result: Any


class BaseTool(ABC):
    name: ToolName | str
    description: str

    @abstractmethod
    async def __call__(self, *args: Any, **kwargs: Any) -> ToolCallResult: ...
