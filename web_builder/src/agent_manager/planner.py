from collections.abc import Sequence
from typing import Any, TypedDict
from uuid import uuid4

from langchain_core.messages import (
    BaseMessage,
    HumanMessage,
    SystemMessage,
    ToolMessage,
)
from langgraph.graph import END, START, StateGraph

from src.agent_manager.agent_worker import AgentWorker
from src.agent_manager.schemas import (
    WORKER_STATEMENT_STATE_KEY,
    PlanResult,
    SkillName,
    StoreContext,
    Task,
    TaskStatus,
    WorkflowNode,
    WorkflowPlan,
)
from src.agent_manager.stage_runner import FIRST_WORKER_STAGE
from src.agent_manager.tracking import stage_execution_context
from src.llm.agent_session import get_current_agent_session
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import PromptLoader
from src.tools.ask_questions import AskQuestionsTool, OpenQuestionnaire
from src.tools.base import select_tools
from src.tools.enums import READ_ONLY_TOOLS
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
    ) -> None:
        self._llm = llm
        self._tools = tools
        self._system_template = PromptLoader.load("planner-system.md")
        self._human_template = PromptLoader.load("planner-human.md")

    async def plan(
        self,
        context: StoreContext,
        open_questionnaire: OpenQuestionnaire | None = None,
    ) -> PlanResult:
        workflow_plan = await self._call_llm(context, open_questionnaire)
        return self.build_plan(context, self.transform_task_list(workflow_plan))

    def build_plan(self, context: StoreContext, task_list: list[Task]) -> PlanResult:
        node_fields = set(WorkflowNode.model_fields)
        graph = self._build_graph(
            plan=WorkflowPlan(
                nodes=[
                    WorkflowNode(**task.model_dump(include=node_fields))
                    for task in task_list
                ]
            ),
            context=context,
            llm=self._llm,
            tools=self._tools,
        )
        logger.info(
            f"Workflow graph and task list built for store {context.store_id} "
            f"with {len(task_list)} task(s): "
            f"{[t.task_id for t in task_list]}"
        )
        return PlanResult(graph=graph, task_list=task_list)

    async def _call_llm(
        self, context: StoreContext, open_questionnaire: OpenQuestionnaire | None
    ) -> WorkflowPlan:
        system_message = self._build_system_message(context)
        human_message = self._build_human_message(context)
        messages: list[BaseMessage] = [
            SystemMessage(content=system_message),
            HumanMessage(content=human_message),
        ]
        ask_tool = AskQuestionsTool(
            open_questionnaire=open_questionnaire,
            already_asked=self._has_asked_questions(),
        )
        planner_tools: list[Any] = [
            *select_tools(self._tools, READ_ONLY_TOOLS),
            ask_tool,
        ]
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

    @staticmethod
    def _has_asked_questions() -> bool:
        session = get_current_agent_session()
        return session is not None and any(
            isinstance(message, ToolMessage) and message.name == "ask_questions"
            for message in session.messages
        )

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

        for stage, node in enumerate(plan.nodes, start=FIRST_WORKER_STAGE):
            if context is not None and llm is not None:
                worker = AgentWorker(
                    node=node,
                    context=context,
                    llm=llm,
                    tools=(
                        select_tools(tools, READ_ONLY_TOOLS)
                        if node.skill == SkillName.UIUX_DESIGNER
                        else tools
                    ),
                    stage=stage,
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
