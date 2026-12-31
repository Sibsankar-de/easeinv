from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar, Token
from pathlib import PurePosixPath

from src.services.command_execution import (
    CommandExecutionError,
    CommandExecutionManager,
    CommandExecutionResult,
    get_command_execution_manager,
)
from src.tools.base import BaseTool

_REPOSITORY_DIR = "repository"
_GENERATED_DIRS = ("node_modules", ".git", ".next")

_CURRENT_STORE_ID: ContextVar[str | None] = ContextVar("current_store_id", default=None)


def get_current_store_id() -> str | None:
    return _CURRENT_STORE_ID.get()


def set_current_store_id(store_id: str | None) -> Token[str | None]:
    return _CURRENT_STORE_ID.set(store_id)


def reset_current_store_id(token: Token[str | None]) -> None:
    _CURRENT_STORE_ID.reset(token)


@contextmanager
def store_execution_context(store_id: str) -> Iterator[None]:
    if not store_id or not store_id.strip():
        raise ValueError("store_id must not be empty.")
    token = set_current_store_id(store_id)
    try:
        yield
    finally:
        reset_current_store_id(token)


class CommandTool(BaseTool):
    def __init__(
        self,
        command_manager: CommandExecutionManager | None = None,
        store_id: str | None = None,
    ) -> None:
        self.command_manager: CommandExecutionManager = (
            command_manager
            if command_manager is not None
            else get_command_execution_manager()
        )
        self.store_id: str | None = store_id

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

    @classmethod
    def resolve_repository_path(cls, safe_path: str, cwd: str | None) -> str:
        return cls.validate_relative_path(str(PurePosixPath(cwd or ".", safe_path)))

    @staticmethod
    def resolve_excluded_dirs(path: str, requested: list[str] | None) -> list[str]:
        """Adds generated folders, whose huge output fills the context, unless `path` is in one."""
        parts = PurePosixPath(path).parts
        cleaned = [name.strip() for name in requested or [] if name.strip()]
        generated = [name for name in _GENERATED_DIRS if name not in parts]
        return list(dict.fromkeys([*cleaned, *generated]))

    async def execute_command(
        self,
        command: str | list[str],
        store_id: str | None = None,
        cwd: str | None = None,
    ) -> CommandExecutionResult:
        resolved_store_id = store_id or self.store_id or get_current_store_id()
        if not resolved_store_id or not resolved_store_id.strip():
            raise ValueError("store_id must be provided or bound in execution context.")

        relative_cwd = self.validate_relative_path(cwd or ".", allow_dot=True)
        return await self.command_manager.execute(
            command=command,
            cwd=str(PurePosixPath(_REPOSITORY_DIR, relative_cwd)),
            store_id=resolved_store_id,
        )

    async def execute_checked(
        self,
        command: str | list[str],
        store_id: str | None = None,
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
