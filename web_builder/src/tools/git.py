import asyncio
from collections.abc import Awaitable, Callable, Sequence
from pathlib import Path
from typing import Annotated, Any

from pydantic import BaseModel, Field

from src.services.command_execution import (
    CommandExecutionError,
    CommandExecutionManager,
)
from src.settings import settings
from src.tools.base import ToolCallResult
from src.utils.logger import get_logger

logger = get_logger(__name__)

GitActionHandler = Callable[..., Awaitable[Any]]

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Execute registered git operations (status, diff, collect_changes, add, commit) "
        "against a repository directory."
    ),
    "params": {
        "action": "Registered git action name to execute.",
        "repo_dir": "Path to the git repository directory.",
    },
}


_UNREVIEWED_FILES = ("package-lock.json",)
_MAX_DIFF_CHARS = 60_000


class GitToolError(Exception):
    pass


class GitChanges(BaseModel):
    modified_files: list[str] = Field(default_factory=list)
    diff: str = ""


class GitTool:
    name: str = "git"
    description: str = TOOL_DESCRIPTIONS["description"]

    def __init__(self, command_manager: CommandExecutionManager | None = None) -> None:
        """
        Pass a command_manager for repositories that agents can write to. Git runs hooks
        and commands from the repository itself, so those must not execute on the host.
        """
        self._command_manager = command_manager
        self._actions: dict[str, GitActionHandler] = {}
        self.register_action("status", self.status)
        self.register_action("diff", self.diff)
        self.register_action("collect_changes", self.collect_changes)
        self.register_action("add", self.add)
        self.register_action("commit", self.commit)

    def register_action(self, action_name: str, handler: GitActionHandler) -> None:
        self._actions[action_name] = handler

    @property
    def available_actions(self) -> tuple[str, ...]:
        return tuple(self._actions.keys())

    async def __call__(
        self,
        action: Annotated[
            str, Field(description=TOOL_DESCRIPTIONS["params"]["action"])
        ],
        repo_dir: Annotated[
            str | Path, Field(description=TOOL_DESCRIPTIONS["params"]["repo_dir"])
        ],
        **kwargs: Any,
    ) -> ToolCallResult:
        handler = self._actions.get(action)
        if handler is None:
            raise GitToolError(
                f"Unknown git action '{action}'. Available: {', '.join(self._actions)}"
            )
        result = await handler(repo_dir, **kwargs)
        return ToolCallResult(result=result)

    async def status(self, repo_dir: str | Path, porcelain: bool = True) -> list[str]:
        repo_path = Path(repo_dir)
        if not repo_path.exists():
            logger.warning(
                f"Repository directory does not exist for git status: {repo_path}"
            )
            return []

        args = ["status", "--porcelain"] if porcelain else ["status"]
        code, stdout, stderr = await self.run(repo_path, args)
        if code != 0:
            logger.warning(f"git {' '.join(args)} failed in {repo_path}: {stderr}")
            return []
        return [line.strip() for line in stdout.splitlines() if line.strip()]

    async def diff(
        self,
        repo_dir: str | Path,
        name_only: bool = False,
        exclude: Sequence[str] = (),
    ) -> str:
        repo_path = Path(repo_dir)
        if not repo_path.exists():
            logger.warning(
                f"Repository directory does not exist for git diff: {repo_path}"
            )
            return ""

        args = ["diff", "--name-only"] if name_only else ["diff"]
        if exclude:
            args.extend(["--", ".", *(f":(exclude){pattern}" for pattern in exclude)])
        code, stdout, stderr = await self.run(repo_path, args)
        if code != 0:
            logger.warning(f"git {' '.join(args)} failed in {repo_path}: {stderr}")
            return ""
        return stdout.strip()

    async def collect_changes(
        self, repo_dir: str | Path, include_untracked: bool = True
    ) -> GitChanges:
        repo_path = Path(repo_dir)
        if not repo_path.exists():
            logger.warning(
                f"Repository directory does not exist for git changes: {repo_path}"
            )
            return GitChanges()

        if include_untracked:
            modified_files = await self.status(repo_path, porcelain=True)
        else:
            names_out = await self.diff(repo_path, name_only=True)
            modified_files = [
                line.strip() for line in names_out.splitlines() if line.strip()
            ]

        git_diff = await self.diff(repo_path, exclude=_UNREVIEWED_FILES)
        if len(git_diff) > _MAX_DIFF_CHARS:
            git_diff = (
                f"{git_diff[:_MAX_DIFF_CHARS]}\n[Diff cut off: {len(git_diff)} characters]"
            )
        return GitChanges(modified_files=modified_files, diff=git_diff)

    async def get_head(self, repo_dir: str | Path) -> str:
        code, stdout, stderr = await self.run(repo_dir, ["rev-parse", "HEAD"])
        if code != 0:
            raise GitToolError(f"git rev-parse failed in {repo_dir}: {stderr}")
        return stdout.strip()

    async def add(
        self, repo_dir: str | Path, paths: Sequence[str] | None = None
    ) -> None:
        repo_path = Path(repo_dir)
        args = ["add", *paths] if paths else ["add", "-A"]
        code, _, stderr = await self.run(repo_path, args)
        if code != 0:
            raise GitToolError(f"git add failed in {repo_path}: {stderr}")

    async def commit(
        self,
        repo_dir: str | Path,
        message: str,
        git_user: str | None = None,
    ) -> bool:
        repo_path = Path(repo_dir)
        status_code, status_out, status_err = await self.run(
            repo_path, ["status", "--porcelain"]
        )
        if status_code != 0:
            raise GitToolError(f"git status failed in {repo_path}: {status_err}")

        if not status_out.strip():
            return False

        await self.add(repo_path)

        resolved_user = git_user if git_user is not None else settings.GIT_USER
        commit_message = message.strip() or "chore: apply store updates"
        commit_code, _, commit_err = await self.run(
            repo_path,
            [
                "-c",
                f"user.name={resolved_user}",
                "-c",
                f"user.email={resolved_user}",
                "commit",
                "-m",
                commit_message,
            ],
        )
        if commit_code != 0:
            raise GitToolError(f"git commit failed in {repo_path}: {commit_err}")

        return True

    async def run(
        self, repo_dir: str | Path, args: Sequence[str]
    ) -> tuple[int, str, str]:
        if self._command_manager is not None:
            try:
                result = await self._command_manager.execute(
                    ["git", *args], cwd=Path(repo_dir)
                )
            except CommandExecutionError as error:
                return 1, "", str(error)
            return result.exit_code, result.stdout, result.stderr.strip()

        try:
            process = await asyncio.create_subprocess_exec(
                "git",
                "-C",
                str(repo_dir),
                *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
        except OSError as error:
            return 1, "", str(error)

        stdout, stderr = await process.communicate()
        return (
            process.returncode if process.returncode is not None else 1,
            stdout.decode("utf-8", errors="replace"),
            stderr.decode("utf-8", errors="replace").strip(),
        )
