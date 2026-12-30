from typing import Annotated, Any
from pydantic import Field

from src.services.command_execution import CommandExecutionError
from src.tools.base import ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName
from src.tools.read_file import build_read_file_command

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Read the contents of multiple files in a single call inside the store working "
        "directory (bound to store_id and optional cwd). Returns a list of entries, each "
        "containing the relative file path (directory + filename) and its content."
    ),
    "params": {
        "paths": "List of relative file paths (directory + filename) to read.",
        "cwd": "Optional working directory relative to the store repository.",
    },
}


class ReadFilesTool(CommandTool):
    name: ToolName = ToolName.READ_FILES
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        paths: Annotated[
            list[str],
            Field(description=TOOL_DESCRIPTIONS["params"]["paths"]),
        ],
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        if not paths:
            raise ValueError("paths must not be empty.")

        entries: list[dict[str, str]] = []
        for raw_path in paths:
            safe_path = self.validate_relative_path(raw_path, allow_dot=False)
            command = build_read_file_command(safe_path)
            try:
                result = await self.execute_checked(command, cwd=cwd)
                entries.append({"path": safe_path, "content": result.stdout})
            except CommandExecutionError as error:
                entries.append(
                    {"path": safe_path, "content": "", "error": str(error)}
                )

        return ToolCallResult(result=entries)
