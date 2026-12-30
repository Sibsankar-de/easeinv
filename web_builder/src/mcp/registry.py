from collections.abc import Mapping
from fastmcp import FastMCP

from src.tools.base import BaseTool
from src.tools.create_file_or_folder import CreateFileOrFolderTool
from src.tools.create_zip import CreateZipTool
from src.tools.enums import ToolName
from src.tools.execute_python import ExecutePythonTool
from src.tools.get_api_docs import GetApiDocsTool
from src.tools.get_dir_tree import GetDirTreeTool
from src.tools.get_store_details import GetStoreDetailsTool
from src.tools.read_file import ReadFileTool
from src.tools.read_files import ReadFilesTool
from src.tools.remove_file import RemoveFileTool
from src.tools.search_content import SearchContentTool
from src.tools.search_files import SearchFilesTool
from src.tools.update_file import UpdateFileTool
from src.tools.web_fetch import WebFetchTool
from src.tools.web_search import WebSearchTool

TOOLS_MAP: dict[ToolName, BaseTool] = {
    ToolName.WEB_SEARCH: WebSearchTool(),
    ToolName.WEB_FETCH: WebFetchTool(),
    ToolName.CREATE_ZIP: CreateZipTool(),
    ToolName.CREATE_FILE_OR_FOLDER: CreateFileOrFolderTool(),
    ToolName.REMOVE_FILE: RemoveFileTool(),
    ToolName.READ_FILE: ReadFileTool(),
    ToolName.READ_FILES: ReadFilesTool(),
    ToolName.UPDATE_FILE: UpdateFileTool(),
    ToolName.GET_DIR_TREE: GetDirTreeTool(),
    ToolName.SEARCH_FILES: SearchFilesTool(),
    ToolName.SEARCH_CONTENT: SearchContentTool(),
    ToolName.EXECUTE_PYTHON: ExecutePythonTool(),
    ToolName.GET_API_DOCS: GetApiDocsTool(),
    ToolName.GET_STORE_DETAILS: GetStoreDetailsTool(),
}


def get_tools_map() -> dict[ToolName, BaseTool]:
    return TOOLS_MAP


def get_agent_tools() -> list[BaseTool]:
    """CreateZipTool is left out: it runs on the host and accepts any host path."""
    return [tool for name, tool in TOOLS_MAP.items() if name != ToolName.CREATE_ZIP]


def get_tool(tool_name: ToolName) -> BaseTool:
    return TOOLS_MAP[tool_name]


def register_tools(
    server: FastMCP, tools: Mapping[ToolName, BaseTool] | None = None
) -> None:
    tool_map = tools if tools is not None else TOOLS_MAP
    for tool_name, tool in tool_map.items():
        server.tool(name=tool_name.value, description=tool.description)(tool.__call__)
