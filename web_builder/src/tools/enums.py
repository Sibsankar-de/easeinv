from enum import StrEnum


class ToolName(StrEnum):
    WEB_SEARCH = "web_search"
    WEB_FETCH = "web_fetch"
    CREATE_ZIP = "create_zip"
    CREATE_FILE_OR_FOLDER = "create_file_or_folder"
    REMOVE_FILE = "remove_file"
    READ_FILE = "read_file"
    READ_FILES = "read_files"
    UPDATE_FILE = "update_file"
    GET_DIR_TREE = "get_dir_tree"
    SEARCH_FILES = "search_files"
    SEARCH_CONTENT = "search_content"
    EXECUTE_PYTHON = "execute_python"
    GET_API_DOCS = "get_api_docs"
    GET_STORE_DETAILS = "get_store_details"


READ_ONLY_TOOLS: frozenset[ToolName] = frozenset(
    {
        ToolName.WEB_SEARCH,
        ToolName.WEB_FETCH,
        ToolName.READ_FILE,
        ToolName.READ_FILES,
        ToolName.GET_DIR_TREE,
        ToolName.SEARCH_FILES,
        ToolName.SEARCH_CONTENT,
        ToolName.GET_API_DOCS,
        ToolName.GET_STORE_DETAILS,
    }
)

WRITE_TOOLS: frozenset[ToolName] = frozenset(
    {ToolName.CREATE_FILE_OR_FOLDER, ToolName.UPDATE_FILE, ToolName.REMOVE_FILE}
)
