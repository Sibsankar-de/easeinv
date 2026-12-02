from typing import Any, TypedDict
import unittest

from langgraph.graph import END, START, StateGraph

from src.agent_manager.graph_executor import GraphExecutionError, GraphExecutor
from src.agent_manager.schemas import (
    WORKER_STATEMENT_STATE_KEY,
    GraphExecutionResult,
    PlanResult,
    Task,
    TaskStatus,
)


class TestGraphExecutor(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.executor = GraphExecutor()

    async def test_execute_sequential_graph_updates_state_and_tasks(self) -> None:
        state_schema = TypedDict("WorkflowState", {"seed": str, "step_one": str, "step_two": str})
        graph: StateGraph = StateGraph(state_schema)

        async def node_one(state: dict[str, Any]) -> dict[str, Any]:
            return {"step_one": f"{state.get('seed', '')}->one"}

        async def node_two(state: dict[str, Any]) -> dict[str, Any]:
            return {"step_two": f"{state.get('step_one', '')}->two"}

        graph.add_node("node_one", node_one)
        graph.add_node("node_two", node_two)
        graph.add_edge(START, "node_one")
        graph.add_edge("node_one", "node_two")
        graph.add_edge("node_two", END)

        tasks = [
            Task(
                task_id="node_one",
                name="Node One",
                work_context="First stage",
                input_context_keys=["seed"],
                output_context_keys=["step_one"],
                depends_on=[],
            ),
            Task(
                task_id="node_two",
                name="Node Two",
                work_context="Second stage",
                input_context_keys=["step_one"],
                output_context_keys=["step_two"],
                depends_on=["node_one"],
            ),
        ]
        plan_result = PlanResult(graph=graph, task_list=tasks)

        result = await self.executor.execute(
            plan_result=plan_result,
            initial_state={"seed": "init"},
            store_id="store-123",
        )

        self.assertIsInstance(result, GraphExecutionResult)
        self.assertEqual(result.final_state["seed"], "init")
        self.assertEqual(result.final_state["step_one"], "init->one")
        self.assertEqual(result.final_state["step_two"], "init->one->two")

        for task in result.task_list:
            self.assertEqual(task.status, TaskStatus.COMPLETED)
            self.assertTrue(task.completed)

    async def test_execute_none_graph_raises(self) -> None:
        plan_result = PlanResult(graph=None, task_list=[])
        with self.assertRaises(GraphExecutionError):
            await self.executor.execute(plan_result=plan_result, store_id="store-123")

    async def test_execute_node_failure_raises_and_preserves_partial_progress(self) -> None:
        state_schema = TypedDict("WorkflowState", {"step_one": str, "step_two": str})
        graph: StateGraph = StateGraph(state_schema)

        async def node_one(state: dict[str, Any]) -> dict[str, Any]:
            return {"step_one": "done"}

        async def node_two(state: dict[str, Any]) -> dict[str, Any]:
            raise RuntimeError("boom")

        graph.add_node("node_one", node_one)
        graph.add_node("node_two", node_two)
        graph.add_edge(START, "node_one")
        graph.add_edge("node_one", "node_two")
        graph.add_edge("node_two", END)

        tasks = [
            Task(
                task_id="node_one",
                name="Node One",
                work_context="First stage",
            ),
            Task(
                task_id="node_two",
                name="Node Two",
                work_context="Failing stage",
                depends_on=["node_one"],
            ),
        ]
        plan_result = PlanResult(graph=graph, task_list=tasks)

        with self.assertRaises(GraphExecutionError):
            await self.executor.execute(plan_result=plan_result, store_id="store-123")

        self.assertEqual(tasks[0].status, TaskStatus.COMPLETED)
        self.assertTrue(tasks[0].completed)
        self.assertEqual(tasks[1].status, TaskStatus.PENDING)
        self.assertFalse(tasks[1].completed)

    async def test_execute_collects_worker_statements_without_polluting_final_state(self) -> None:
        state_schema = TypedDict(
            "WorkflowState",
            {"step_one": str, "step_two": str, WORKER_STATEMENT_STATE_KEY: str},
        )
        graph: StateGraph = StateGraph(state_schema)

        async def node_one(state: dict[str, Any]) -> dict[str, Any]:
            return {
                "step_one": "done_1",
                WORKER_STATEMENT_STATE_KEY: "- Created `Header.tsx`",
            }

        async def node_two(state: dict[str, Any]) -> dict[str, Any]:
            return {
                "step_two": "done_2",
                WORKER_STATEMENT_STATE_KEY: "- Updated `layout.tsx`",
            }

        graph.add_node("node_one", node_one)
        graph.add_node("node_two", node_two)
        graph.add_edge(START, "node_one")
        graph.add_edge("node_one", "node_two")
        graph.add_edge("node_two", END)

        tasks = [
            Task(task_id="node_one", name="Node One", work_context="First"),
            Task(
                task_id="node_two",
                name="Node Two",
                work_context="Second",
                depends_on=["node_one"],
            ),
        ]
        result = await self.executor.execute(
            plan_result=PlanResult(graph=graph, task_list=tasks),
            store_id="store-123",
        )

        self.assertEqual(
            result.worker_statements,
            ["- Created `Header.tsx`", "- Updated `layout.tsx`"],
        )
        self.assertNotIn(WORKER_STATEMENT_STATE_KEY, result.final_state)
