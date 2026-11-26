import unittest
from unittest.mock import AsyncMock, MagicMock

from src.agent_manager.agent_worker import AgentWorker
from src.agent_manager.schemas import NodeOutput, StoreContext, WorkflowNode
from src.llm.openrouter import OpenRouterLLM


class TestAgentWorker(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.mock_llm = MagicMock(spec=OpenRouterLLM)
        self.node = WorkflowNode(
            node_id="build_header",
            name="Build Header Component",
            work_context="Construct sticky header with logo and navigation links.",
            input_context_keys=["theme_config"],
            output_context_keys=["header_component", "nav_items"],
            depends_on=[],
        )
        self.context = StoreContext(
            store_id="store-101",
            prompt="Create a high-end streetwear store.",
            design="Dark mode, bold typography.",
            changelog="Initial release.",
            architecture="Next.js App Router.",
            agent_guidelines="Strict typing, modular OOP.",
        )
        self.worker = AgentWorker(
            node=self.node,
            context=self.context,
            llm=self.mock_llm,
        )

    def test_build_system_message(self) -> None:
        sys_msg = self.worker._build_system_message()
        self.assertIn("Dark mode, bold typography.", sys_msg)
        self.assertIn("Initial release.", sys_msg)
        self.assertIn("Next.js App Router.", sys_msg)
        self.assertIn("Strict typing, modular OOP.", sys_msg)
        self.assertIn("autonomous coding worker", sys_msg.lower())

    def test_build_human_message_with_input_contexts(self) -> None:
        state = {"theme_config": "{\"color\": \"black\"}"}
        human_msg = self.worker._build_human_message(state)
        self.assertIn("build_header", human_msg)
        self.assertIn("Build Header Component", human_msg)
        self.assertIn("Construct sticky header with logo and navigation links.", human_msg)
        self.assertIn("header_component, nav_items", human_msg)
        self.assertIn("theme_config", human_msg)
        self.assertIn("{\"color\": \"black\"}", human_msg)
        self.assertIn("Create a high-end streetwear store.", human_msg)

    def test_build_human_message_without_input_contexts(self) -> None:
        state: dict[str, str] = {}
        human_msg = self.worker._build_human_message(state)
        self.assertIn("None (initial stage or no input dependencies)", human_msg)

    async def test_execute_success(self) -> None:
        mock_output = NodeOutput(
            outputs={
                "header_component": "<Header />",
                "nav_items": "['Home', 'Shop']",
            },
            summary="Header created successfully",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=mock_output)

        state = {"theme_config": "default_theme"}
        result = await self.worker(state)

        self.mock_llm.invoke_loop.assert_awaited_once()
        self.assertEqual(result["header_component"], "<Header />")
        self.assertEqual(result["nav_items"], "['Home', 'Shop']")

    async def test_extract_outputs_fills_missing_keys(self) -> None:
        mock_output = NodeOutput(
            outputs={"header_component": "<Header />"},
            summary="Partial",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=mock_output)

        result = await self.worker.execute({})
        self.assertEqual(result["header_component"], "<Header />")
        self.assertIn("nav_items", result)
        self.assertEqual(result["nav_items"], "")

    async def test_extract_outputs_from_dict_and_string(self) -> None:
        outputs_dict = self.worker._extract_outputs({"header_component": "Code"})
        self.assertEqual(outputs_dict["header_component"], "Code")
        self.assertEqual(outputs_dict["nav_items"], "")

        outputs_str = self.worker._extract_outputs("raw result")
        self.assertEqual(outputs_str["header_component"], "raw result")
        self.assertEqual(outputs_str["nav_items"], "raw result")
