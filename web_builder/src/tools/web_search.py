from typing import Annotated, Any
from exa_py import AsyncExa
from pydantic import Field

from src.config.exa import get_exa_client
from src.tools.base import BaseTool, ToolCallResult
from src.tools.enums import ToolName


TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Search the web using the Exa search engine. Accepts a search query and optional "
        "num_results (default 5) to retrieve relevant web search results and metadata."
    ),
    "params": {
        "query": "Search query string to run on Exa.",
        "num_results": "Maximum number of search results to return.",
    },
}


class WebSearchTool(BaseTool):
    name: ToolName = ToolName.WEB_SEARCH
    description: str = TOOL_DESCRIPTIONS["description"]

    def __init__(self, client: AsyncExa | None = None) -> None:
        self.client: AsyncExa = client if client is not None else get_exa_client()

    async def __call__(
        self,
        query: Annotated[str, Field(description=TOOL_DESCRIPTIONS["params"]["query"])],
        num_results: Annotated[
            int, Field(description=TOOL_DESCRIPTIONS["params"]["num_results"])
        ] = 5,
    ) -> ToolCallResult:
        response = await self.client.search(query=query, num_results=num_results)
        return ToolCallResult(result={"search_results": response})
