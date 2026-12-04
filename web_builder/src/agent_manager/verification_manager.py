import asyncio
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from src.agent_manager.schemas import StoreContext, VerificationResult
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import PromptLoader
from src.settings import Settings, settings
from src.utils.logger import get_logger
from src.utils.message_builder import build_message
from src.utils.store import normalize_store_id

logger = get_logger(__name__)


class VerificationManager:
    def __init__(
        self,
        llm: OpenRouterLLM,
        tools: Sequence[Any] | None = None,
        app_settings: Settings = settings,
    ) -> None:
        self._llm: OpenRouterLLM = llm
        self._tools: Sequence[Any] | None = tools
        self._settings: Settings = app_settings
        self._system_template: str = PromptLoader.load("verification-system.md")
        self._human_template: str = PromptLoader.load("verification-human.md")

    async def verify(
        self,
        context: StoreContext,
        worker_statements: Sequence[str] | None = None,
    ) -> VerificationResult | None:
        repo_dir = self._resolve_repo_dir(context.store_id)
        modified_files, git_diff = await self._collect_git_changes(repo_dir)

        statements = [s.strip() for s in (worker_statements or []) if s and s.strip()]
        system_message = self._build_system_message(context)
        human_message = self._build_human_message(
            context=context,
            worker_statements=statements,
            modified_files=modified_files,
            git_diff=git_diff,
        )
        messages: list[BaseMessage] = [
            SystemMessage(content=system_message),
            HumanMessage(content=human_message),
        ]

        logger.info(
            f"VerificationManager starting verification for store {context.store_id} "
            f"({len(modified_files)} modified file(s))"
        )
        try:
            result = await self._llm.invoke_loop(
                messages=messages,
                tools=self._tools,
                output_schema=VerificationResult,
                store_id=context.store_id,
            )
        except Exception as error:
            logger.warning(
                f"VerificationManager failed for store {context.store_id}; "
                f"dropping verification error: {error}"
            )
            return None

        if not isinstance(result, VerificationResult):
            logger.warning(
                f"VerificationManager received unexpected output type "
                f"'{type(result).__name__}' for store {context.store_id}; dropping."
            )
            return None

        if not result.passed or result.issues:
            logger.warning(
                f"VerificationManager found issue(s) for store {context.store_id} "
                f"(dropping): issues={result.issues}; summary={result.summary}"
            )
        else:
            logger.info(
                f"VerificationManager passed for store {context.store_id}: {result.summary}"
            )
        return result

    def _resolve_repo_dir(self, store_id: str) -> Path:
        store_folder = normalize_store_id(store_id)
        return Path(self._settings.WORKSPACE_DIR).resolve() / store_folder / "repository"

    async def _collect_git_changes(self, repo_dir: Path) -> tuple[list[str], str]:
        if not repo_dir.exists():
            logger.warning(f"Repository directory does not exist for git diff: {repo_dir}")
            return [], ""

        names_out = await self._run_git_command(repo_dir, ["diff", "--name-only"])
        diff_out = await self._run_git_command(repo_dir, ["diff"])
        modified_files = [
            line.strip() for line in names_out.splitlines() if line.strip()
        ]
        return modified_files, diff_out.strip()

    async def _run_git_command(self, repo_dir: Path, args: list[str]) -> str:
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
            logger.warning(f"Failed to invoke git in {repo_dir}: {error}")
            return ""

        stdout, stderr = await process.communicate()
        if process.returncode != 0:
            err_msg = stderr.decode("utf-8", errors="replace").strip()
            logger.warning(
                f"git {' '.join(args)} exited with {process.returncode} in {repo_dir}: {err_msg}"
            )
            return ""
        return stdout.decode("utf-8", errors="replace")

    def _build_system_message(self, context: StoreContext) -> str:
        return build_message(
            self._system_template,
            {
                "changelog": context.changelog,
                "agent_guidelines": context.agent_guidelines,
            },
        )

    def _build_human_message(
        self,
        context: StoreContext,
        worker_statements: list[str],
        modified_files: list[str],
        git_diff: str,
    ) -> str:
        statements_str = (
            "\n\n".join(worker_statements)
            if worker_statements
            else "None recorded"
        )
        modified_files_str = (
            "\n".join(f"- {path}" for path in modified_files)
            if modified_files
            else "None"
        )
        git_diff_str = git_diff if git_diff else "No git diff available."
        return build_message(
            self._human_template,
            {
                "prompt": context.prompt,
                "worker_statements": statements_str,
                "modified_files": modified_files_str,
                "git_diff": git_diff_str,
            },
        )
