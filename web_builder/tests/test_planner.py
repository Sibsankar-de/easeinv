import unittest
from uuid import UUID

from langgraph.graph import StateGraph

from src.agent_manager.planner import Planner
from src.agent_manager.schemas import PlanResult, StoreContext, TaskStatus
from src.llm.openrouter import get_openrouter_llm
from src.settings import Settings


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
