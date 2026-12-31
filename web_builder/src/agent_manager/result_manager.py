from collections.abc import Sequence
from datetime import datetime, timezone
from pathlib import Path

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from src.agent_manager.schemas import ResultOutput, StoreContext
from src.agent_manager.tracking import get_current_run_tracker, stage_execution_context
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import PromptLoader
from src.settings import Settings, settings
from src.tools.git import GitTool, GitToolError
from src.utils.logger import get_logger
from src.utils.message_builder import build_message
from src.utils.store import remove_external_symlinks, resolve_repo_dir

logger = get_logger(__name__)


class ResultManagerError(Exception):
    pass


class ResultManager:
    def __init__(
        self,
        llm: OpenRouterLLM,
        git_tool: GitTool | None = None,
        app_settings: Settings = settings,
    ) -> None:
        self._llm: OpenRouterLLM = llm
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

        remove_external_symlinks(repo_dir)
        self._write_changelog(repo_dir, result)
        tracker = get_current_run_tracker()
        if tracker is not None:
            await tracker.emit_message(
                message=result.user_message.strip(),
                stage="result",
                agent_id=self._llm.last_run.agent_run_id
                if self._llm.last_run is not None
                else None,
            )
        return result

    def _write_changelog(self, repo_dir: Path, result: ResultOutput) -> None:
        entry = result.changelog_entry.strip()
        if not entry:
            return
        path = repo_dir / "changelog.md"
        current = path.read_text(encoding="utf-8").rstrip() if path.exists() else ""
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        path.write_text(f"{current}\n\n### {timestamp}\n\n{entry}\n", encoding="utf-8")

    async def commit(self, store_id: str, commit_message: str) -> None:
        repo_dir = resolve_repo_dir(store_id, self._settings.WORKSPACE_DIR)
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
