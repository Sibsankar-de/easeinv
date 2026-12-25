from typing import Any

from src.prompt.loader import PromptLoader
from src.tools.base import BaseTool, ToolCallResult
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Read the full Easeinv external storefront API usage documentation (/api/v1/*) "
        "including authentication, API key scopes, request/response schemas, envelopes, "
        "and BFF security rules."
    ),
}


class GetApiDocsTool(BaseTool):
    name: ToolName = ToolName.GET_API_DOCS
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(self) -> ToolCallResult:
        document = PromptLoader.load("api-docs.md")
        return ToolCallResult(result=document)
