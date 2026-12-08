from collections.abc import Sequence
from pathlib import Path
from typing import Any

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from src.agent_manager.schemas import ResultOutput, StoreContext
from src.agent_manager.tracking import get_current_run_tracker, stage_execution_context
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import PromptLoader
from src.settings import Settings, settings
from src.tools.git import GitTool, GitToolError
from src.utils.logger import get_logger
from src.utils.message_builder import build_message
from src.utils.store import resolve_repo_dir

logger = get_logger(__name__)


class ResultManagerError(Exception):
    pass


class ResultManager:
    def __init__(
        self,
        llm: OpenRouterLLM,
        tools: Sequence[Any] | None = None,
        git_tool: GitTool | None = None,
        app_settings: Settings = settings,
    ) -> None:
        self._llm: OpenRouterLLM = llm
        self._tools: Sequence[Any] | None = tools
        self._git_tool: GitTool = git_tool if git_tool is not None else GitTool()
        self._settings: Settings = app_settings
        self._system_template: str = PromptLoader.load("result-system.md")
        self._human_template: str = PromptLoader.load("result-human.md")

    async def finalize(
        self,
        context: StoreContext,
        worker_statements: Sequence[str] | None = None,
    ) -> ResultOutput:
        repo_dir = resolve_repo_dir(context.store_id, self._settings.WORKSPACE_DIR)
        if not repo_dir.exists():
            raise ResultManagerError(
                f"Repository directory does not exist for store {context.store_id}: {repo_dir}"
            )

        changes = await self._git_tool.collect_changes(repo_dir, include_untracked=True)
        statements = [s.strip() for s in (worker_statements or []) if s and s.strip()]

        messages: list[BaseMessage] = [
            SystemMessage(content=self._build_system_message(context)),
            HumanMessage(
                content=self._build_human_message(
                    context=context,
                    worker_statements=statements,
                    modified_files=changes.modified_files,
                    git_diff=changes.diff,
                )
            ),
        ]

        logger.info(
            f"ResultManager finalizing results for store {context.store_id} "
            f"({len(changes.modified_files)} changed file(s))"
        )
        try:
            with stage_execution_context("result"):
                result = await self._llm.invoke_loop(
                    messages=messages,
                    tools=self._tools,
                    output_schema=ResultOutput,
                    store_id=context.store_id,
                )
        except Exception as error:
            raise ResultManagerError(
                f"ResultManager LLM invocation failed for store {context.store_id}: {error}"
            ) from error

        if not isinstance(result, ResultOutput):
            raise ResultManagerError(
                f"ResultManager received unexpected output type "
                f"'{type(result).__name__}' for store {context.store_id}"
            )

        self._write_documentation(repo_dir, result)
        await self._commit_changes(repo_dir, context.store_id, result.commit_message)
        tracker = get_current_run_tracker()
        if tracker is not None:
            commit_msg = result.commit_message.strip() or "chore: apply store updates"
            await tracker.emit_message(
                message=f"Finalized store changes: {commit_msg}",
                stage="result",
                agent_id=self._llm.last_run.agent_run_id
                if self._llm.last_run is not None
                else None,
            )
        return result

    def _write_documentation(self, repo_dir: Path, result: ResultOutput) -> None:
        if result.changelog.strip():
            (repo_dir / "changelog.md").write_text(result.changelog, encoding="utf-8")

        if result.architecture is not None and result.architecture.strip():
            (repo_dir / "architecture.md").write_text(
                result.architecture, encoding="utf-8"
            )

    async def _commit_changes(
        self, repo_dir: Path, store_id: str, commit_message: str
    ) -> None:
        try:
            committed = await self._git_tool.commit(
                repo_dir=repo_dir,
                message=commit_message,
                git_user=self._settings.GIT_USER,
            )
        except GitToolError as error:
            raise ResultManagerError(
                f"Failed to commit changes for store {store_id}: {error}"
            ) from error

        if not committed:
            logger.info(f"ResultManager found no changes to commit for store {store_id}")
            return

        message = commit_message.strip() or "chore: apply store updates"
        logger.info(
            f"ResultManager committed changes for store {store_id} with message '{message}'"
        )

    def _build_system_message(self, context: StoreContext) -> str:
        return build_message(
            self._system_template,
            {
                "changelog": context.changelog,
                "architecture": context.architecture,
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
