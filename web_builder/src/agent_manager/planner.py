from collections.abc import Sequence
from typing import Any, TypedDict
from uuid import uuid4

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from langgraph.graph import END, START, StateGraph

from src.agent_manager.agent_worker import AgentWorker
from src.agent_manager.schemas import (
    WORKER_STATEMENT_STATE_KEY,
    PlanResult,
    StoreContext,
    Task,
    TaskStatus,
    WorkflowPlan,
)
from src.agent_manager.tracking import get_current_run_tracker, stage_execution_context
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import PromptLoader
from src.services.user_interaction import UserInteractionManager
from src.utils.logger import get_logger
from src.utils.message_builder import build_message

logger = get_logger(__name__)


class PlannerError(Exception):
    pass


class Planner:
    def __init__(
        self,
        llm: OpenRouterLLM,
        tools: Sequence[Any] | None = None,
        user_interaction_manager: UserInteractionManager | None = None,
        question_timeout_seconds: float = 43200.0,
    ) -> None:
        self._llm = llm
        self._tools = tools
        self._user_interaction_manager = user_interaction_manager
        self._question_timeout_seconds = question_timeout_seconds
        self._system_template = PromptLoader.load("planner-system.md")
        self._human_template = PromptLoader.load("planner-human.md")

    async def plan(self, context: StoreContext) -> PlanResult:
        workflow_plan = await self._call_llm(context)
        graph = self._build_graph(
            plan=workflow_plan,
            context=context,
            llm=self._llm,
            tools=self._tools,
        )
        task_list = self.transform_task_list(workflow_plan)
        logger.info(
            f"Workflow graph and task list built for store {context.store_id} "
            f"with {len(task_list)} task(s): "
            f"{[t.task_id for t in task_list]}"
        )
        return PlanResult(graph=graph, task_list=task_list)

    async def _call_llm(self, context: StoreContext) -> WorkflowPlan:
        system_message = self._build_system_message(context)
        human_message = self._build_human_message(context)
        messages: list[BaseMessage] = [
            SystemMessage(content=system_message),
            HumanMessage(content=human_message),
        ]
        tracker = get_current_run_tracker()

        from src.tools.ask_questions import AskQuestionsTool

        ask_tool = AskQuestionsTool(
            interaction_manager=self._user_interaction_manager,
            timeout_seconds=self._question_timeout_seconds,
            job_id=tracker.job_id if tracker is not None else None,
            emit_questionnaire=(
                tracker.emit_questionnaire_event if tracker is not None else None
            ),
        )
        planner_tools: list[Any] = [*(self._tools or []), ask_tool]
        with stage_execution_context("planner"):
            result = await self._llm.invoke_loop(
                messages=messages,
                tools=planner_tools,
                output_schema=WorkflowPlan,
                store_id=context.store_id,
            )
        if not isinstance(result, WorkflowPlan):
            raise PlannerError(
                f"LLM returned unexpected type: {type(result).__name__}. Expected WorkflowPlan."
            )
        if not result.nodes:
            raise PlannerError("LLM returned an empty workflow plan with no nodes.")
        return result

    def _build_system_message(self, context: StoreContext) -> str:
        return build_message(
            self._system_template,
            {
                "design": context.design,
                "changelog": context.changelog,
                "architecture": context.architecture,
                "agent_guidelines": context.agent_guidelines,
            },
        )

    def _build_human_message(self, context: StoreContext) -> str:
        return build_message(self._human_template, {"prompt": context.prompt})

    @staticmethod
    def transform_task_list(plan: WorkflowPlan) -> list[Task]:
        return [
            Task(
                task_id=str(uuid4()),
                node_id=node.node_id,
                name=node.name,
                skill=node.skill,
                work_context=node.work_context,
                input_context_keys=list(node.input_context_keys),
                output_context_keys=list(node.output_context_keys),
                depends_on=list(node.depends_on),
                status=TaskStatus.PENDING,
                completed=False,
            )
            for node in plan.nodes
        ]

    _build_task_list = transform_task_list

    @classmethod
    def _build_graph(
        cls,
        plan: WorkflowPlan,
        context: StoreContext | None = None,
        llm: OpenRouterLLM | None = None,
        tools: Sequence[Any] | None = None,
    ) -> StateGraph:
        all_keys: set[str] = set()
        for node in plan.nodes:
            all_keys.update(node.input_context_keys)
            all_keys.update(node.output_context_keys)

        state_fields: dict[str, Any] = {key: str for key in all_keys}
        state_fields[WORKER_STATEMENT_STATE_KEY] = str
        state_schema = TypedDict("WorkflowState", state_fields)
        graph: StateGraph = StateGraph(state_schema)

        def _stub_node(state: dict[str, Any]) -> dict[str, Any]:
            return state

        for node in plan.nodes:
            if context is not None and llm is not None:
                worker = AgentWorker(
                    node=node,
                    context=context,
                    llm=llm,
                    tools=tools,
                )
                graph.add_node(node.node_id, worker)
            else:
                graph.add_node(node.node_id, _stub_node)

        node_ids = [n.node_id for n in plan.nodes]
        graph.add_edge(START, node_ids[0])
        for i in range(len(node_ids) - 1):
            graph.add_edge(node_ids[i], node_ids[i + 1])
        graph.add_edge(node_ids[-1], END)

        return graph
