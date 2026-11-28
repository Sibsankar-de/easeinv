from pathlib import PurePosixPath

from src.services.command_execution import (
    CommandExecutionError,
    CommandExecutionManager,
    CommandExecutionResult,
    get_command_execution_manager,
)
from src.tools.base import BaseTool


class CommandTool(BaseTool):
    def __init__(
        self,
        command_manager: CommandExecutionManager | None = None,
    ) -> None:
        self.command_manager: CommandExecutionManager = (
            command_manager
            if command_manager is not None
            else get_command_execution_manager()
        )

    @staticmethod
    def validate_relative_path(path: str, allow_dot: bool = False) -> str:
        raw = path.strip()
        if not raw:
            raise ValueError("Path must not be empty.")

        posix = PurePosixPath(raw)
        if posix.is_absolute():
            raise ValueError(
                f"Path '{path}' must be relative to the working directory."
            )

        parts: list[str] = []
        for part in posix.parts:
            if part == "..":
                if not parts:
                    raise ValueError(
                        f"Path '{path}' escapes the working directory boundary."
                    )
                parts.pop()
            elif part != ".":
                parts.append(part)

        if not parts:
            if allow_dot:
                return "."
            raise ValueError(
                f"Path '{path}' cannot refer to the working directory root."
            )

        return str(PurePosixPath(*parts))

    async def execute_command(
        self,
        command: str | list[str],
        store_id: str,
        cwd: str | None = None,
    ) -> CommandExecutionResult:
        if not store_id or not store_id.strip():
            raise ValueError("store_id must not be empty.")

        return await self.command_manager.execute(
            command=command,
            cwd=cwd,
            store_id=store_id,
        )

    async def execute_checked(
        self,
        command: str | list[str],
        store_id: str,
        cwd: str | None = None,
    ) -> CommandExecutionResult:
        result = await self.execute_command(
            command=command,
            store_id=store_id,
            cwd=cwd,
        )
        if result.exit_code != 0:
            error_detail = result.stderr.strip() or result.stdout.strip()
            raise CommandExecutionError(
                error_detail or f"Command failed with exit code {result.exit_code}"
            )
        return result
