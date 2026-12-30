import unittest
from unittest.mock import AsyncMock, MagicMock

from pydantic import ValidationError

from src.agent_manager.agent_worker import AgentWorker
from src.agent_manager.planner import Planner
from src.agent_manager.schemas import (
    WORKER_STATEMENT_STATE_KEY,
    NodeOutput,
    SkillName,
    StoreContext,
    WorkflowNode,
    WorkflowPlan,
    build_node_output_schema,
)
from src.llm.openrouter import OpenRouterLLM
from src.prompt.loader import SKILL_PROMPT_MAP, PromptLoader


class TestAgentWorker(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.mock_llm = MagicMock(spec=OpenRouterLLM)
        self.node = WorkflowNode(
            node_id="build_header",
            name="Build Header Component",
            skill=SkillName.WEB_DEVELOPER,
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
        self.assertIn("assigned skill: web_developer", sys_msg.lower())
        self.assertIn("implementing ui designs", sys_msg.lower())
        self.assertIn("short markdown stating what changes you made", sys_msg.lower())

    def test_uiux_designer_skill_loaded_in_system_message(self) -> None:
        ui_node = WorkflowNode(
            node_id="design_header",
            name="Design Header UI",
            skill=SkillName.UIUX_DESIGNER,
            work_context="Design a responsive sticky header layout.",
            input_context_keys=[],
            output_context_keys=["header_design_spec"],
            depends_on=[],
        )
        ui_worker = AgentWorker(node=ui_node, context=self.context, llm=self.mock_llm)
        sys_msg = ui_worker._build_system_message()
        self.assertIn("assigned skill: uiux_designer", sys_msg.lower())
        self.assertIn("ui/ux designer", sys_msg.lower())
        self.assertIn("design only", sys_msg.lower())

    def test_skill_prompt_map_and_loader(self) -> None:
        self.assertIn(SkillName.UIUX_DESIGNER, SKILL_PROMPT_MAP)
        self.assertIn(SkillName.WEB_DEVELOPER, SKILL_PROMPT_MAP)
        for skill_key in SKILL_PROMPT_MAP:
            content = PromptLoader.load_skill(skill_key)
            self.assertTrue(content.strip())
        with self.assertRaises(ValueError):
            PromptLoader.load_skill("unknown_skill")

    def test_planner_transform_task_list_preserves_skill(self) -> None:
        plan = WorkflowPlan(
            nodes=[
                WorkflowNode(
                    node_id="design_hero",
                    name="Design Hero",
                    skill=SkillName.UIUX_DESIGNER,
                    work_context="Design hero section.",
                    input_context_keys=[],
                    output_context_keys=["hero_spec"],
                    depends_on=[],
                ),
                WorkflowNode(
                    node_id="implement_hero",
                    name="Implement Hero",
                    skill=SkillName.WEB_DEVELOPER,
                    work_context="Implement hero section.",
                    input_context_keys=["hero_spec"],
                    output_context_keys=["hero_files"],
                    depends_on=["design_hero"],
                ),
            ]
        )
        tasks = Planner.transform_task_list(plan)
        self.assertEqual(tasks[0].skill, SkillName.UIUX_DESIGNER)
        self.assertEqual(tasks[1].skill, SkillName.WEB_DEVELOPER)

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
        self.assertEqual(result[WORKER_STATEMENT_STATE_KEY], "Header created successfully")

    async def test_execute_omits_empty_summary_statement(self) -> None:
        mock_output = NodeOutput(
            outputs={"header_component": "<Header />", "nav_items": "[]"},
            summary="   ",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=mock_output)

        result = await self.worker.execute({})
        self.assertNotIn(WORKER_STATEMENT_STATE_KEY, result)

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

    async def test_execute_returns_the_declared_keys_as_a_dict(self) -> None:
        schema = build_node_output_schema(["header_component", "nav_items"])
        output = schema.model_validate(
            {"outputs": {"header_component": "H", "nav_items": "N"}, "summary": "s"}
        )
        self.assertEqual(
            self.worker._extract_outputs(output),
            {"header_component": "H", "nav_items": "N"},
        )

    def test_output_schema_requires_each_declared_key(self) -> None:
        schema = build_node_output_schema(["hero_spec"])
        with self.assertRaises(ValidationError):
            schema.model_validate({"outputs": {}, "summary": "s"})

        json_schema = schema.model_json_schema()
        self.assertEqual(json_schema["required"], ["outputs", "summary"])
        self.assertFalse(json_schema["additionalProperties"])
        self.assertEqual(
            json_schema["$defs"]["NodeOutputs"]["required"], ["hero_spec"]
        )
