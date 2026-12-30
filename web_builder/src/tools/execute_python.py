from typing import Annotated, Any
from pydantic import Field

from src.tools.base import ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Execute inline Python 3.12 code directly inside the store working directory "
        "(bound to store_id and optional cwd) using the command executor, without "
        "writing it to a file. Returns exit_code, stdout, and stderr."
    ),
    "params": {
        "code": "Inline Python code string to execute.",
        "cli_args": "Optional list of command-line arguments passed to the Python process.",
        "cwd": "Optional working directory relative to the store repository.",
    },
}


class ExecutePythonTool(CommandTool):
    name: ToolName = ToolName.EXECUTE_PYTHON
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        code: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["code"]),
        ],
        cli_args: Annotated[
            list[str] | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cli_args"]),
        ] = None,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        if not code.strip():
            raise ValueError("code must not be empty.")

        extra_args = cli_args or []
        command = ["python3", "-c", code, *extra_args]

        result = await self.execute_command(command, cwd=cwd)
        return ToolCallResult(
            result={
                "exit_code": result.exit_code,
                "stdout": result.stdout,
                "stderr": result.stderr,
            }
        )
