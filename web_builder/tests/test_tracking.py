import io
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import UUID

from langchain_core.messages import AIMessage, HumanMessage

from src.agent_manager.manager import AgentManager
from src.agent_manager.planner import Planner
from src.agent_manager.schemas import (
    ActionState,
    GraphExecutionResult,
    PlanResult,
    ResultOutput,
    SkillName,
    StoreContext,
    TaskStatus,
    VerificationResult,
    WorkflowNode,
    WorkflowPlan,
)
from src.agent_manager.tracking import (
    RunTracker,
    build_action_title,
    run_tracker_context,
    stage_execution_context,
    task_execution_context,
)
from src.llm.openrouter import OpenRouterLLM
from src.schemas.job import Job, JobPayload, JobType
from src.services.command_execution import CommandExecutionResult
from src.settings import Settings
from src.tools.base import BaseTool, ToolCallResult
from src.tools.enums import ToolName
from tests.fakes import InMemoryJobRepository, build_task


def _fake_executor() -> AsyncMock:
    executor = AsyncMock()
    executor.execute.return_value = CommandExecutionResult(
        exit_code=0, stdout="", stderr=""
    )
    return executor


class _FakeReadTool(BaseTool):
    name = ToolName.READ_FILE
    description = "Read a file"

    async def __call__(self, path: str = "") -> ToolCallResult:
        return ToolCallResult(result=f"contents of {path}")


class _FailingTool(BaseTool):
    name = ToolName.UPDATE_FILE
    description = "Update a file"

    async def __call__(self, path: str = "") -> ToolCallResult:
        raise RuntimeError(f"cannot update {path}")


class TestTracking(unittest.IsolatedAsyncioTestCase):
    def test_build_action_title(self) -> None:
        self.assertEqual(
            build_action_title("read_file", {"path": "src/app.py"}),
            "Read file: src/app.py",
        )
        self.assertEqual(build_action_title("execute_python", {}), "Execute Python")
        self.assertEqual(
            build_action_title("custom_tool", {"query": "hello"}),
            "Custom tool: hello",
        )
        long_path = "a/" * 40 + "file.py"
        title = build_action_title("read_file", {"path": long_path})
        self.assertTrue(title.startswith("Read file: "))
        self.assertTrue(title.endswith("..."))

    def test_planner_assigns_uuid_task_id_and_preserves_node_id(self) -> None:
        plan = WorkflowPlan(
            nodes=[
                WorkflowNode(
                    node_id="design_step",
                    name="Design",
                    skill=SkillName.UIUX_DESIGNER,
                    work_context="Design UI",
                    input_context_keys=[],
                    output_context_keys=["spec"],
                    depends_on=[],
                )
            ]
        )
        tasks = Planner.transform_task_list(plan)
        self.assertEqual(len(tasks), 1)
        UUID(tasks[0].task_id)
        self.assertEqual(tasks[0].node_id, "design_step")
        self.assertNotEqual(tasks[0].task_id, tasks[0].node_id)
        self.assertEqual(tasks[0].status, TaskStatus.PENDING)

    async def test_invoke_loop_tracks_agent_run_and_actions(self) -> None:
        llm = OpenRouterLLM(
            Settings(OPENROUTER_API_KEY="test-key", OPENROUTER_MODEL="test-model")
        )
        tool_call_response = AIMessage(
            content="",
            tool_calls=[
                {"name": "read_file", "args": {"path": "src/app.py"}, "id": "tc-1"},
                {"name": "update_file", "args": {"path": "src/app.py"}, "id": "tc-2"},
                {"name": "missing_tool", "args": {}, "id": "tc-3"},
            ],
        )
        final_response = AIMessage(content="Done")

        bound_model = MagicMock()
        bound_model.ainvoke = AsyncMock(
            side_effect=[tool_call_response, final_response]
        )
        chat_model = MagicMock()
        chat_model.bind_tools.return_value = bound_model

        tracker = RunTracker(job_id="job-1", store_id="store-1")

        with (
            patch.object(llm, "get_chat_model", return_value=chat_model),
            run_tracker_context(tracker),
            stage_execution_context("worker:build"),
            task_execution_context("task-uuid-1"),
        ):
            res = await llm.invoke_loop(
                messages=[HumanMessage(content="go")],
                tools=[_FakeReadTool(), _FailingTool()],
            )

        self.assertEqual(res.content, "Done")
        self.assertIsNotNone(llm.last_run)
        assert llm.last_run is not None
        UUID(llm.last_run.agent_run_id)
        self.assertEqual(llm.last_run.job_run_id, tracker.run_id)
        self.assertEqual(llm.last_run.task_id, "task-uuid-1")
        self.assertEqual(llm.last_run.stage, "worker:build")
        self.assertEqual(llm.last_run.status, TaskStatus.COMPLETED)

        actions = llm.last_run.actions
        self.assertEqual(len(actions), 3)
        for action in actions:
            UUID(action.action_id)
            self.assertEqual(action.agent_run_id, llm.last_run.agent_run_id)

        self.assertEqual(actions[0].action_title, "Read file: src/app.py")
        self.assertEqual(actions[0].action_state, ActionState.COMPLETED)
        self.assertIsNone(actions[0].error)

        self.assertEqual(actions[1].action_title, "Update file: src/app.py")
        self.assertEqual(actions[1].action_state, ActionState.FAILED)
        self.assertIn("cannot update src/app.py", actions[1].error or "")

        self.assertEqual(actions[2].action_title, "Missing tool")
        self.assertEqual(actions[2].action_state, ActionState.FAILED)
        self.assertIn("not found", actions[2].error or "")

        self.assertEqual(len(tracker.state.agent_runs), 1)
        self.assertEqual(len(tracker.state.actions), 3)

    async def test_agent_manager_assigns_job_run_id_and_tracks_state(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            workspace_dir = Path(tmp)
            app_settings = Settings(
                WORKSPACE_DIR=str(workspace_dir),
                S3_BUCKET_NAME="test-bucket",
                OPENROUTER_API_KEY="test-key",
                OPENROUTER_MODEL="test-model",
            )
            s3_client = MagicMock()
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, "w") as zf:
                zf.writestr("design.md", "d")
                zf.writestr("changelog.md", "c")
            repo_zip = buf.getvalue()

            def fake_download(Bucket: str, Key: str, Fileobj: io.BytesIO) -> None:
                if Key.endswith("repository.zip"):
                    Fileobj.write(repo_zip)

            s3_client.download_fileobj.side_effect = fake_download

            manager = AgentManager(
                s3_client=s3_client,
                command_executor=_fake_executor(),
                tools=[MagicMock()],
                job_repository=InMemoryJobRepository(),
                llm=MagicMock(),
                app_settings=app_settings,
            )
            manager._context_builder.build = AsyncMock(
                return_value=StoreContext(
                    store_id="store-9",
                    prompt="p",
                    design="d",
                    changelog="c",
                    architecture="a",
                    agent_guidelines="g",
                )
            )
            manager._planner.plan = AsyncMock(
                return_value=PlanResult(graph=None, task_list=[build_task()])
            )
            manager._graph_executor.execute = AsyncMock(
                return_value=GraphExecutionResult(final_state={}, task_list=[])
            )
            manager._verification_manager.verify = AsyncMock(
                return_value=VerificationResult(passed=True)
            )
            manager._result_manager.finalize = AsyncMock(
                return_value=ResultOutput(changelog_entry="c", user_message="Done.")
            )

            job = Job(
                job_id="job-9",
                store_id="store-9",
                type=JobType.WEB_BUILDER_STORE_DEVELOP,
                payload=JobPayload(prompt="p"),
            )
            result = await manager.run(job)

            UUID(result.run_id)
            run_state = manager.get_job_run_state("job-9")
            self.assertIsNotNone(run_state)
            assert run_state is not None
            self.assertEqual(run_state.run_id, result.run_id)
            self.assertEqual(run_state.status, TaskStatus.COMPLETED)
            self.assertIs(manager.get_run_state(result.run_id), run_state)
