from typing import Annotated, Any
from exa_py import AsyncExa
from pydantic import Field

from src.config.exa import get_exa_client
from src.tools.base import BaseTool, ToolCallResult
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Fetch webpage contents for one or more URLs using Exa. Accepts a single URL string "
        "or a list of URLs and returns the extracted page contents and metadata."
    ),
    "params": {
        "urls": "Single URL string or list of URLs to fetch contents from.",
    },
}


class WebFetchTool(BaseTool):
    name: ToolName = ToolName.WEB_FETCH
    description: str = TOOL_DESCRIPTIONS["description"]

    def __init__(self, client: AsyncExa | None = None) -> None:
        self.client: AsyncExa = client if client is not None else get_exa_client()

    async def __call__(
        self,
        urls: Annotated[
            list[str] | str,
            Field(description=TOOL_DESCRIPTIONS["params"]["urls"]),
        ],
    ) -> ToolCallResult:
        target_urls: list[str] = [urls] if isinstance(urls, str) else urls
        response = await self.client.get_contents(urls=target_urls)
        return ToolCallResult(result={"fetch_results": response})
