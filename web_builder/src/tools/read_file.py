from typing import Annotated, Any
from pydantic import Field

from src.tools.base import MAX_TOOL_RESULT_CHARS, ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName
from src.tools.file_view import FileView

_MAX_CONTENT_SIZE = MAX_TOOL_RESULT_CHARS - 150

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Read the contents of a file inside the store working directory (bound to store_id "
        "and optional cwd). Optionally provide 1-based inclusive start_line and end_line to "
        "read a specific line range instead of the full file, keeping token usage minimal for "
        "large files. A long file is cut at the end of a line, with a note that tells where to "
        "continue. Paths must be relative to the working directory."
    ),
    "params": {
        "path": "Relative path of the file to read.",
        "start_line": "Optional 1-based inclusive starting line number.",
        "end_line": "Optional 1-based inclusive ending line number.",
        "cwd": "Optional working directory relative to the store repository.",
    },
}


def build_read_file_command(safe_path: str) -> list[str]:
    script = (
        'if [ ! -f "$1" ]; then echo "File does not exist: $1" >&2; exit 1; fi; '
        'cat -- "$1"'
    )
    return ["bash", "-c", script, "_", safe_path]


class ReadFileTool(CommandTool):
    name: ToolName = ToolName.READ_FILE
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        path: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["path"]),
        ],
        start_line: Annotated[
            int | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["start_line"]),
        ] = None,
        end_line: Annotated[
            int | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["end_line"]),
        ] = None,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        safe_path = self.validate_relative_path(path, allow_dot=False)
        if start_line is not None and start_line < 1:
            raise ValueError("start_line must be >= 1.")
        if end_line is not None and end_line < (start_line or 1):
            raise ValueError("end_line must be >= start_line.")

        result = await self.execute_checked(build_read_file_command(safe_path), cwd=cwd)
        view = FileView(
            path=self.resolve_repository_path(safe_path, cwd),
            text=result.stdout,
            max_size=_MAX_CONTENT_SIZE,
            start_line=start_line,
            end_line=end_line,
        )
        text = view.content if view.note is None else f"{view.content}\n{view.note}"
        return ToolCallResult(result=text, file_ranges=[view.range])
