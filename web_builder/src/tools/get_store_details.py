from src.services.easeinv_client import EaseinvClient
from src.tools.base import BaseTool, ToolCallResult
from src.tools.command_base import get_current_store_id
from src.tools.enums import ToolName

TOOL_DESCRIPTION = (
    "Get the current details of this store as saved by its owner: name, currency, country, "
    " logo and favicon URLs, contact details, and SEO title, description, and "
    "keywords. Call it before writing or updating the store details that are hard coded "
    "in the store code. A null value or an empty list means the owner has not set it."
)


class GetStoreDetailsTool(BaseTool):
    name: ToolName = ToolName.GET_STORE_DETAILS
    description: str = TOOL_DESCRIPTION

    def __init__(self, easeinv_client: EaseinvClient | None = None) -> None:
        self.easeinv_client: EaseinvClient = (
            easeinv_client if easeinv_client is not None else EaseinvClient()
        )

    async def __call__(self) -> ToolCallResult:
        store_id = get_current_store_id()
        if not store_id:
            raise ValueError("store_id must be bound in execution context.")
        return ToolCallResult(
            result=await self.easeinv_client.get_store_details(store_id)
        )
