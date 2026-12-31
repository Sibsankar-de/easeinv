from collections.abc import Sequence
from typing import Any

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from src.agent_manager.schemas import (
    WORKER_STATEMENT_STATE_KEY,
    NodeOutput,
    StoreContext,
    WorkflowNode,
    build_node_output_schema,
)
from src.agent_manager.stage_runner import (
    FIRST_WORKER_STAGE,
    get_current_stage_runner,
)
from src.agent_manager.tracking import (
    get_current_run_tracker,
    stage_execution_context,
    task_execution_context,
)
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import PromptLoader
from src.utils.logger import get_logger
from src.utils.message_builder import build_message

logger = get_logger(__name__)


class AgentWorkerError(Exception):
    pass


class AgentWorker:
    def __init__(
        self,
        node: WorkflowNode,
        context: StoreContext,
        llm: OpenRouterLLM,
        tools: Sequence[Any] | None = None,
        stage: int = FIRST_WORKER_STAGE,
    ) -> None:
        self.node: WorkflowNode = node
        self.context: StoreContext = context
        self.llm: OpenRouterLLM = llm
        self.tools: Sequence[Any] | None = tools
        self.stage: int = stage
        self._instruction_template: str = PromptLoader.load("agent-instruction.md")
        self._skill_instructions: str = PromptLoader.load_skill(node.skill)
        self._human_template: str = PromptLoader.load("agent-human.md")

    async def __call__(self, state: dict[str, Any]) -> dict[str, Any]:
        runner = get_current_stage_runner()
        if runner is None:
            return await self.execute(state)
        return await runner.run(
            stage=self.stage,
            name=f"worker:{self.node.node_id}",
            output_type=dict[str, Any],
            action=lambda: self.execute(state),
        )

    async def execute(self, state: dict[str, Any]) -> dict[str, Any]:
        logger.info(
            f"AgentWorker [{self.node.node_id}] starting execution for stage '{self.node.name}'"
        )
        system_message = self._build_system_message()
        human_message = self._build_human_message(state)

        messages: list[BaseMessage] = [
            SystemMessage(content=system_message),
            HumanMessage(content=human_message),
        ]

        tracker = get_current_run_tracker()
        task_id = (
            tracker.get_task_id_for_node(self.node.node_id)
            if tracker is not None
            else None
        )
        with stage_execution_context(
            f"worker:{self.node.node_id}"
        ), task_execution_context(task_id):
            result = await self.llm.invoke_loop(
                messages=messages,
                tools=self.tools,
                output_schema=build_node_output_schema(
                    self.node.output_context_keys
                ),
                store_id=self.context.store_id,
            )

        outputs = self._extract_outputs(result)
        summary = self._extract_summary(result)
        if summary:
            outputs[WORKER_STATEMENT_STATE_KEY] = summary
        logger.info(
            f"AgentWorker [{self.node.node_id}] finished stage '{self.node.name}' "
            f"with keys: {list(outputs.keys())}"
        )
        return outputs

    def _build_system_message(self) -> str:
        return build_message(
            self._instruction_template,
            {
                "skill_name": str(self.node.skill),
                "skill_instructions": self._skill_instructions,
                "design": self.context.design,
                "changelog": self.context.changelog,
                "architecture": self.context.architecture,
                "agent_guidelines": self.context.agent_guidelines,
            },
        )

    def _build_human_message(self, state: dict[str, Any]) -> str:
        input_data: dict[str, str] = {
            key: str(state[key]) for key in self.node.input_context_keys if key in state
        }
        if input_data:
            input_contexts_str = "\n\n".join(
                f"#### {key}\n{val}" for key, val in input_data.items()
            )
        else:
            input_contexts_str = "None (initial stage or no input dependencies)"

        output_keys_str = (
            ", ".join(self.node.output_context_keys)
            if self.node.output_context_keys
            else "None"
        )

        return build_message(
            self._human_template,
            {
                "name": self.node.name,
                "node_id": self.node.node_id,
                "work_context": self.node.work_context,
                "output_context_keys": output_keys_str,
                "input_contexts": input_contexts_str,
                "prompt": self.context.prompt,
            },
        )

    def _extract_outputs(self, result: Any) -> dict[str, Any]:
        if isinstance(result, NodeOutput):
            outputs = result.model_dump()["outputs"]
        elif isinstance(result, dict):
            outputs = dict(result)
        else:
            outputs = {key: str(result) for key in self.node.output_context_keys}

        for key in self.node.output_context_keys:
            outputs.setdefault(key, "")
        return outputs

    @staticmethod
    def _extract_summary(result: Any) -> str:
        if isinstance(result, NodeOutput):
            return result.summary.strip()
        if isinstance(result, dict):
            summary = result.get("summary", "")
            return summary.strip() if isinstance(summary, str) else ""
        return ""
