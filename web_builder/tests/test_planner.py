import unittest
from unittest.mock import AsyncMock, MagicMock
from uuid import UUID

from langgraph.graph import StateGraph

from src.agent_manager.planner import Planner
from src.agent_manager.schemas import (
    PlanResult,
    SkillName,
    StoreContext,
    TaskStatus,
    WorkflowNode,
    WorkflowPlan,
)
from src.llm.openrouter import get_openrouter_llm
from src.services.user_interaction import UserInteractionManager
from src.settings import Settings
from src.tools.ask_questions import AskQuestionsTool


class TestPlannerLive(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.settings = Settings()
        if not self.settings.OPENROUTER_API_KEY:
            self.skipTest("OPENROUTER_API_KEY is not configured in environment")
        self.llm = get_openrouter_llm(self.settings)
        self.planner = Planner(llm=self.llm)
        self.mock_context = StoreContext(
            store_id="store-test-live",
            prompt="Add a hero banner and a product showcase grid to the home page.",
            design="Modern minimalist apparel store, black and white palette, clean typography.",
            changelog="v0.1.0: initial scaffolding with header and footer.",
            architecture="Next.js App Router with Tailwind CSS, components in src/components.",
            agent_guidelines="Follow single responsibility, strict typing, and clean component structure.",
        )

    async def test_live_planner_graph_and_task_list(self) -> None:
        result: PlanResult = await self.planner.plan(self.mock_context)

        self.assertIsInstance(result, PlanResult)
        self.assertGreater(len(result.task_list), 0)

        for task in result.task_list:
            self.assertTrue(task.task_id)
            UUID(task.task_id)
            self.assertTrue(task.node_id)
            self.assertTrue(task.name)
            self.assertTrue(task.work_context)
            self.assertEqual(task.status, TaskStatus.PENDING)
            self.assertEqual(task.status, "pending")
            self.assertFalse(task.completed)
            self.assertNotEqual(task.node_id, task.task_id)

        graph, tasks = result
        self.assertIs(graph, result.graph)
        self.assertEqual(tasks, result.task_list)

        self.assertIsInstance(result.graph, StateGraph)
        compiled_graph = result.graph.compile()
        self.assertIsNotNone(compiled_graph)

        graph_node_keys = set(result.graph.nodes.keys())
        for task in result.task_list:
            self.assertIn(task.node_id, graph_node_keys)


class TestPlannerQuestionAccess(unittest.IsolatedAsyncioTestCase):
    async def test_planner_receives_ask_questions_tool_and_workers_do_not(self) -> None:
        mock_llm = MagicMock()
        mock_llm.invoke_loop = AsyncMock(
            return_value=WorkflowPlan(
                nodes=[
                    WorkflowNode(
                        node_id="build_page",
                        name="Build page",
                        skill=SkillName.WEB_DEVELOPER,
                        work_context="Implement page",
                        input_context_keys=[],
                        output_context_keys=["done"],
                        depends_on=[],
                    )
                ]
            )
        )
        shared_tool = MagicMock(name="read_file_tool")
        interaction_manager = UserInteractionManager()
        planner = Planner(
            llm=mock_llm,
            tools=[shared_tool],
            user_interaction_manager=interaction_manager,
            question_timeout_seconds=45.0,
        )
        context = StoreContext(
            store_id="store-1",
            prompt="Add hero",
            design="Minimal",
            changelog="",
            architecture="",
            agent_guidelines="",
        )

        result = await planner.plan(context)

        planner_tools = mock_llm.invoke_loop.call_args.kwargs["tools"]
        self.assertIn(shared_tool, planner_tools)
        ask_tools = [t for t in planner_tools if isinstance(t, AskQuestionsTool)]
        self.assertEqual(len(ask_tools), 1)
        self.assertEqual(ask_tools[0]._timeout_seconds, 45.0)

        self.assertIsNotNone(result.graph)
        assert result.graph is not None
        worker_runnable = result.graph.nodes["build_page"].runnable.afunc
        self.assertEqual(worker_runnable.tools, [shared_tool])
        self.assertFalse(
            any(isinstance(t, AskQuestionsTool) for t in worker_runnable.tools)
        )
