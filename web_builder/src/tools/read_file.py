from typing import Annotated, Any
from pydantic import Field

from src.tools.base import ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Read the contents of a file inside the store working directory (bound to store_id "
        "and optional cwd). Optionally provide 1-based inclusive start_line and end_line to "
        "read a specific line range instead of the full file, keeping token usage minimal for "
        "large files. Paths must be relative to the working directory."
    ),
    "params": {
        "path": "Relative path of the file to read.",
        "store_id": "Store identifier used to isolate and bind execution.",
        "start_line": "Optional 1-based inclusive starting line number.",
        "end_line": "Optional 1-based inclusive ending line number.",
        "cwd": "Optional working directory relative to the store workspace.",
    },
}


class ReadFileTool(CommandTool):
    name: ToolName = ToolName.READ_FILE
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        path: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["path"]),
        ],
        store_id: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["store_id"]),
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
        if end_line is not None and end_line < 1:
            raise ValueError("end_line must be >= 1.")
        if start_line is not None and end_line is not None and end_line < start_line:
            raise ValueError("end_line must be >= start_line.")

        if start_line is not None and end_line is not None:
            read_cmd = f'sed -n "{start_line},{end_line}p" -- "$1"'
        elif start_line is not None:
            read_cmd = f'sed -n "{start_line},\\$p" -- "$1"'
        elif end_line is not None:
            read_cmd = f'sed -n "1,{end_line}p" -- "$1"'
        else:
            read_cmd = 'cat -- "$1"'

        script = (
            'if [ ! -f "$1" ]; then echo "File does not exist: $1" >&2; exit 1; fi; '
            f"{read_cmd}"
        )
        command = ["bash", "-c", script, "_", safe_path]
        result = await self.execute_checked(command, store_id=store_id, cwd=cwd)
        return ToolCallResult(result=result.stdout)
