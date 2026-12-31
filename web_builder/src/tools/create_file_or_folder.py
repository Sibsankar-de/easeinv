from typing import Annotated, Any
from pydantic import Field

from src.tools.base import FileRange, ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName
from src.tools.file_view import split_lines

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Create a new file or directory inside the store working directory (bound to store_id "
        "and optional cwd). Set is_directory=True to create a folder (including missing parents), "
        "or is_directory=False to create a file with optional content. Fails if the target "
        "already exists unless overwrite=True. Paths must be relative to the working directory."
    ),
    "params": {
        "path": "Relative path of the file or directory to create.",
        "is_directory": "Set True to create a directory instead of a file.",
        "content": "Initial text content to write when creating a file.",
        "overwrite": "Set True to overwrite an existing file.",
        "cwd": "Optional working directory relative to the store repository.",
    },
}


class CreateFileOrFolderTool(CommandTool):
    name: ToolName = ToolName.CREATE_FILE_OR_FOLDER
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        path: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["path"]),
        ],
        is_directory: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["is_directory"]),
        ] = False,
        content: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["content"]),
        ] = "",
        overwrite: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["overwrite"]),
        ] = False,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        safe_path = self.validate_relative_path(path, allow_dot=False)

        if is_directory:
            command: list[str] = ["mkdir", "-p", "--", safe_path]
            await self.execute_checked(command, cwd=cwd)
            return ToolCallResult(result=f"Created directory: {safe_path}")

        if overwrite:
            script = 'mkdir -p -- "$(dirname "$1")" && printf "%s" "$2" > "$1"'
        else:
            script = (
                'if [ -e "$1" ]; then echo "Path already exists: $1" >&2; exit 1; fi; '
                'mkdir -p -- "$(dirname "$1")" && printf "%s" "$2" > "$1"'
            )

        command = ["bash", "-c", script, "_", safe_path, content]
        await self.execute_checked(command, cwd=cwd)
        lines = len(split_lines(content))
        written = FileRange(
            path=self.resolve_repository_path(safe_path, cwd),
            first=1,
            last=lines,
            total=lines,
        )
        return ToolCallResult(result=f"Created file: {safe_path}", file_ranges=[written])
