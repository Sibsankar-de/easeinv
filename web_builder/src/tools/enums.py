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
