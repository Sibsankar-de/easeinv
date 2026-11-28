from typing import Annotated, Any
from pydantic import Field

from src.tools.base import ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Remove a file or directory inside the store working directory (bound to store_id "
        "and optional cwd). Fails if the target does not exist. Set recursive=True to remove "
        "directories and their contents; otherwise only files can be removed. Paths must be "
        "relative to the working directory and cannot target the root."
    ),
    "params": {
        "path": "Relative path of the file or directory to remove.",
        "store_id": "Store identifier used to isolate and bind execution.",
        "recursive": "Set True to recursively remove directories and their contents.",
        "cwd": "Optional working directory relative to the store workspace.",
    },
}


class RemoveFileTool(CommandTool):
    name: ToolName = ToolName.REMOVE_FILE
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
        recursive: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["recursive"]),
        ] = False,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        safe_path = self.validate_relative_path(path, allow_dot=False)

        if recursive:
            script = (
                'if [ ! -e "$1" ]; then echo "Path does not exist: $1" >&2; exit 1; fi; '
                'rm -rf -- "$1"'
            )
        else:
            script = (
                'if [ ! -e "$1" ]; then echo "Path does not exist: $1" >&2; exit 1; fi; '
                'if [ -d "$1" ]; then echo "Path is a directory; set recursive=true to remove: $1" >&2; exit 1; fi; '
                'rm -f -- "$1"'
            )

        command = ["bash", "-c", script, "_", safe_path]
        await self.execute_checked(command, store_id=store_id, cwd=cwd)
        return ToolCallResult(result=f"Removed: {safe_path}")
