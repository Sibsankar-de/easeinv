from collections.abc import Sequence
from typing import Any

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from src.agent_manager.schemas import StoreContext, VerificationResult
from src.agent_manager.tracking import stage_execution_context
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import PromptLoader
from src.settings import Settings, settings
from src.tools.base import select_tools
from src.tools.enums import READ_ONLY_TOOLS, ToolName
from src.tools.git import GitTool
from src.utils.logger import get_logger
from src.utils.message_builder import build_message
from src.utils.store import resolve_repo_dir

logger = get_logger(__name__)


class VerificationManager:
    def __init__(
        self,
        llm: OpenRouterLLM,
        tools: Sequence[Any] | None = None,
        git_tool: GitTool | None = None,
        app_settings: Settings = settings,
    ) -> None:
        self._llm: OpenRouterLLM = llm
        self._tools: Sequence[Any] | None = select_tools(
            tools, READ_ONLY_TOOLS | {ToolName.EXECUTE_PYTHON}
        )
        self._git_tool: GitTool = git_tool if git_tool is not None else GitTool()
        self._settings: Settings = app_settings
        self._system_template: str = PromptLoader.load("verification-system.md")
        self._human_template: str = PromptLoader.load("verification-human.md")

    async def verify(
        self,
        context: StoreContext,
        worker_statements: Sequence[str] | None = None,
    ) -> VerificationResult | None:
        repo_dir = resolve_repo_dir(context.store_id, self._settings.WORKSPACE_DIR)
        changes = await self._git_tool.collect_changes(repo_dir, include_untracked=True)

        statements = [s.strip() for s in (worker_statements or []) if s and s.strip()]
        system_message = self._build_system_message(context)
        human_message = self._build_human_message(
            context=context,
            worker_statements=statements,
            modified_files=changes.modified_files,
            git_diff=changes.diff,
        )
        messages: list[BaseMessage] = [
            SystemMessage(content=system_message),
            HumanMessage(content=human_message),
        ]

        logger.info(
            f"VerificationManager starting verification for store {context.store_id} "
            f"({len(changes.modified_files)} modified file(s))"
        )
        try:
            with stage_execution_context("verification"):
                result = await self._llm.invoke_loop(
                    messages=messages,
                    tools=self._tools,
                    output_schema=VerificationResult,
                    max_iterations=self._settings.VERIFICATION_MAX_ITERATIONS,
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
