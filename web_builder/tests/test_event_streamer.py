import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from langchain_core.messages import AIMessage, HumanMessage
from langgraph.graph import END, START, StateGraph

from src.agent_manager.event_streamer import EventStreamer, RabbitMQEventPublisher
from src.agent_manager.graph_executor import GraphExecutionError, GraphExecutor
from src.agent_manager.manager import AgentManager
from src.agent_manager.result_manager import ResultManager
from src.agent_manager.schemas import (
    ActionEvent,
    ActionLog,
    ActionState,
    EndEvent,
    ErrorEvent,
    EventType,
    GraphExecutionResult,
    MessageEvent,
    PlanResult,
    QuestionItem,
    ResultOutput,
    SkillName,
    StoreContext,
    Task,
    TaskEvent,
    TaskStatus,
    VerificationResult,
)
from src.agent_manager.tracking import (
    RunTracker,
    run_tracker_context,
    stage_execution_context,
    task_execution_context,
)
from src.config.rabbitmq import RabbitMQConfig
from src.llm.openrouter import OpenRouterLLM
from src.schemas.job import Job, JobPayload, JobType
from src.services.job_manager import JobManager
from src.settings import Settings
from src.tools.base import BaseTool, ToolCallResult
from src.tools.enums import ToolName
from src.tools.git import GitChanges


class _InMemoryPublisher:
    def __init__(self, should_fail: bool = False) -> None:
        self.published: list[tuple[str, dict[str, object]]] = []
        self.should_fail = should_fail

    async def publish(self, queue_name: str, payload: str) -> None:
        if self.should_fail:
            raise RuntimeError("Broker unavailable")
        self.published.append((queue_name, json.loads(payload)))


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


class TestEventStreamer(unittest.IsolatedAsyncioTestCase):
    async def test_event_streamer_publishes_all_event_types(self) -> None:
        publisher = _InMemoryPublisher()
        streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")

        await streamer.emit_task_event(job_id="job-1", task_list=[], task_id="t-1", agent_id="a-1")
        await streamer.emit_action_event(
            job_id="job-1",
            agent_id="a-2",
            stage="verification",
            action_log=ActionLog(
                action_id="act-1",
                action_state=ActionState.COMPLETED,
                action_title="Read file: app.py",
                tool_name="read_file",
                agent_id="a-2",
                stage="verification",
            ),
        )
        await streamer.emit_message_event(
            job_id="job-1", message="Committed changes", stage="result", agent_id="a-3"
        )
        await streamer.emit_questionnaire_event(
            job_id="job-1",
            questions=[
                QuestionItem(
                    question_id="q1",
                    question="Which style?",
                    options=["Minimal", "Bold"],
                )
            ],
            timeout_seconds=120.0,
            stage="planner",
        )
        await streamer.emit_end_event(
            job_id="job-1", store_id="store-1", run_id="run-1", status=TaskStatus.COMPLETED
        )
        await streamer.emit_error_event(
            job_id="job-1", error="Boom", run_id="run-1", task_id="t-1"
        )

        self.assertEqual(len(publisher.published), 6)
        self.assertTrue(all(q == "event-stream-queue" for q, _ in publisher.published))
        event_types = [payload["event_type"] for _, payload in publisher.published]
        self.assertEqual(
            event_types,
            [
                EventType.TASK_EVENT,
                EventType.ACTION_EVENT,
                EventType.MESSAGE_EVENT,
                EventType.QUESTIONNAIRE_EVENT,
                EventType.END_EVENT,
                EventType.ERROR_EVENT,
            ],
        )

    async def test_event_streamer_logs_and_drops_publish_errors(self) -> None:
        publisher = _InMemoryPublisher(should_fail=True)
        streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")
        event = await streamer.emit_message_event(job_id="job-1", message="hello")
        self.assertIsInstance(event, MessageEvent)
        self.assertEqual(len(publisher.published), 0)

    async def test_rabbitmq_event_publisher_and_queue_declaration(self) -> None:
        config = RabbitMQConfig(
            connection_uri="amqp://localhost",
            job_queue_name="jobs",
            retry_delay_ms=1000,
            event_stream_queue_name="event-stream-queue",
        )
        channel = MagicMock()
        channel.is_closed = False
        channel.declare_queue = AsyncMock(return_value=MagicMock(name="event_q"))
        channel.default_exchange = MagicMock()
        channel.default_exchange.publish = AsyncMock()

        await config.declare_event_stream_queue(channel)
        channel.declare_queue.assert_awaited_once_with("event-stream-queue", durable=True)

        publisher = RabbitMQEventPublisher(channel)
        await publisher.publish("event-stream-queue", '{"ok": true}')
        channel.default_exchange.publish.assert_awaited_once()

    async def test_tasking_worker_streams_task_event_and_error_event(self) -> None:
        publisher = _InMemoryPublisher()
        streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")
        tracker = RunTracker(job_id="job-1", store_id="store-1", event_streamer=streamer)
        task = Task(
            task_id="task-1",
            node_id="build_ui",
            name="Build UI",
            skill=SkillName.WEB_DEVELOPER,
            work_context="Implement UI",
        )
        tracker.set_tasks([task])

        llm = OpenRouterLLM(
            Settings(OPENROUTER_API_KEY="test-key", OPENROUTER_MODEL="test-model")
        )
        tool_calls = AIMessage(
            content="",
            tool_calls=[
                {"name": "read_file", "args": {"path": "src/app.py"}, "id": "tc-1"},
                {"name": "update_file", "args": {"path": "src/app.py"}, "id": "tc-2"},
            ],
        )
        final_msg = AIMessage(content="Done")
        bound_model = MagicMock()
        bound_model.ainvoke = AsyncMock(side_effect=[tool_calls, final_msg])
        chat_model = MagicMock()
        chat_model.bind_tools.return_value = bound_model

        with (
            patch.object(llm, "get_chat_model", return_value=chat_model),
            run_tracker_context(tracker),
            stage_execution_context("worker:build_ui"),
            task_execution_context("task-1"),
        ):
            await llm.invoke_loop(
                messages=[HumanMessage(content="go")],
                tools=[_FakeReadTool(), _FailingTool()],
            )

        task_events = [
            TaskEvent.model_validate(p)
            for _, p in publisher.published
            if p["event_type"] == EventType.TASK_EVENT
        ]
        error_events = [
            ErrorEvent.model_validate(p)
            for _, p in publisher.published
            if p["event_type"] == EventType.ERROR_EVENT
        ]
        self.assertEqual(len(task_events), 4)
        last_task_event = task_events[-1]
        self.assertEqual(last_task_event.job_id, "job-1")
        self.assertEqual(last_task_event.task_id, "task-1")
        self.assertEqual(len(last_task_event.task_list), 1)
        self.assertEqual(len(last_task_event.task_list[0].action_log), 2)
        self.assertEqual(
            last_task_event.task_list[0].action_log[0].action_state,
            ActionState.COMPLETED,
        )
        self.assertEqual(
            last_task_event.task_list[0].action_log[1].action_state,
            ActionState.FAILED,
        )

        self.assertEqual(len(error_events), 1)
        self.assertEqual(error_events[0].task_id, "task-1")
        self.assertIn("cannot update src/app.py", error_events[0].error)

    async def test_non_tasking_agent_streams_action_event(self) -> None:
        publisher = _InMemoryPublisher()
        streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")
        tracker = RunTracker(job_id="job-2", store_id="store-2", event_streamer=streamer)

        llm = OpenRouterLLM(
            Settings(OPENROUTER_API_KEY="test-key", OPENROUTER_MODEL="test-model")
        )
        tool_calls = AIMessage(
            content="",
            tool_calls=[
                {"name": "read_file", "args": {"path": "changelog.md"}, "id": "tc-1"},
            ],
        )
        final_msg = AIMessage(content="Verified")
        bound_model = MagicMock()
        bound_model.ainvoke = AsyncMock(side_effect=[tool_calls, final_msg])
        chat_model = MagicMock()
        chat_model.bind_tools.return_value = bound_model

        with (
            patch.object(llm, "get_chat_model", return_value=chat_model),
            run_tracker_context(tracker),
            stage_execution_context("verification"),
        ):
            await llm.invoke_loop(
                messages=[HumanMessage(content="verify")],
                tools=[_FakeReadTool()],
            )

        action_events = [
            ActionEvent.model_validate(p)
            for _, p in publisher.published
            if p["event_type"] == EventType.ACTION_EVENT
        ]
        self.assertEqual(len(action_events), 2)
        self.assertEqual(action_events[0].action_log.action_state, ActionState.RUNNING)
        self.assertEqual(action_events[1].action_log.action_state, ActionState.COMPLETED)
        self.assertEqual(action_events[1].stage, "verification")
        self.assertEqual(action_events[1].job_id, "job-2")

    async def test_graph_executor_streams_task_and_error_events(self) -> None:
        publisher = _InMemoryPublisher()
        streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")
        tracker = RunTracker(job_id="job-3", store_id="store-3", event_streamer=streamer)
        task = Task(
            task_id="task-err",
            node_id="step_1",
            name="Step 1",
            work_context="Fail deliberately",
        )
        tracker.set_tasks([task])

        graph: StateGraph = StateGraph(dict)

        def _boom(state: dict[str, object]) -> dict[str, object]:
            raise RuntimeError("node exploded")

        graph.add_node("step_1", _boom)
        graph.add_edge(START, "step_1")
        graph.add_edge("step_1", END)

        executor = GraphExecutor()
        with run_tracker_context(tracker):
            with self.assertRaises(GraphExecutionError):
                await executor.execute(
                    PlanResult(graph=graph, task_list=[task]),
                    store_id="store-3",
                )

        task_events = [
            TaskEvent.model_validate(p)
            for _, p in publisher.published
            if p["event_type"] == EventType.TASK_EVENT
        ]
        error_events = [
            ErrorEvent.model_validate(p)
            for _, p in publisher.published
            if p["event_type"] == EventType.ERROR_EVENT
        ]
        self.assertEqual(task_events[0].task_list[0].state, TaskStatus.RUNNING)
        self.assertEqual(task_events[-1].task_list[0].state, TaskStatus.FAILED)
        self.assertEqual(len(error_events), 1)
        self.assertEqual(error_events[0].task_id, "task-err")
        self.assertIn("node exploded", error_events[0].error)

    async def test_result_manager_emits_message_event(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            workspace_dir = Path(tmp)
            repo_dir = workspace_dir / "store-4" / "repository"
            repo_dir.mkdir(parents=True)
            app_settings = Settings(
                WORKSPACE_DIR=str(workspace_dir),
                OPENROUTER_API_KEY="test-key",
                OPENROUTER_MODEL="test-model",
            )
            llm = MagicMock()
            llm.last_run = MagicMock(agent_run_id="agent-res-1")
            llm.invoke_loop = AsyncMock(
                return_value=ResultOutput(
                    changelog="# Changelog",
                    architecture=None,
                    commit_message="feat: update storefront",
                )
            )
            git_tool = MagicMock()
            git_tool.collect_changes = AsyncMock(
                return_value=GitChanges(modified_files=["src/app.tsx"], diff="diff")
            )
            git_tool.commit = AsyncMock(return_value=True)

            publisher = _InMemoryPublisher()
            streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")
            tracker = RunTracker(job_id="job-4", store_id="store-4", event_streamer=streamer)

            manager = ResultManager(
                llm=llm,
                git_tool=git_tool,
                app_settings=app_settings,
            )
            context = StoreContext(
                store_id="store-4",
                prompt="p",
                design="d",
                changelog="c",
                architecture="a",
                agent_guidelines="g",
            )
            with run_tracker_context(tracker):
                await manager.finalize(context=context)

            msg_events = [
                MessageEvent.model_validate(p)
                for _, p in publisher.published
                if p["event_type"] == EventType.MESSAGE_EVENT
            ]
            self.assertEqual(len(msg_events), 1)
            self.assertIn("feat: update storefront", msg_events[0].message)
            self.assertEqual(msg_events[0].stage, "result")

    async def test_agent_manager_emits_end_event_and_error_event(self) -> None:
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
                zf.writestr("architecture.md", "a")
            repo_zip = buf.getvalue()
            s3_client.download_fileobj.side_effect = (
                lambda Bucket, Key, Fileobj: Fileobj.write(repo_zip)
                if Key.endswith("repository.zip")
                else None
            )

            publisher = _InMemoryPublisher()
            streamer = EventStreamer(publisher=publisher, queue_name="event-stream-queue")

            manager = AgentManager(
                s3_client=s3_client,
                llm=MagicMock(),
                app_settings=app_settings,
                event_streamer=streamer,
            )
            manager._context_builder.build = AsyncMock(
                return_value=StoreContext(
                    store_id="store-5",
                    prompt="p",
                    design="d",
                    changelog="c",
                    architecture="a",
                    agent_guidelines="g",
                )
            )
            manager._planner.plan = AsyncMock(return_value=MagicMock(task_list=[]))
            manager._graph_executor.execute = AsyncMock(
                return_value=GraphExecutionResult(final_state={}, task_list=[])
            )
            manager._verification_manager.verify = AsyncMock(
                return_value=VerificationResult(passed=True)
            )
            manager._result_manager.finalize = AsyncMock(
                return_value=ResultOutput(changelog="c")
            )

            job = Job(
                job_id="job-5",
                store_id="store-5",
                type=JobType.WEB_BUILDER_STORE_DEVELOP,
                payload=JobPayload(prompt="Update store"),
            )
            await manager.run(job)

            end_events = [
                EndEvent.model_validate(p)
                for _, p in publisher.published
                if p["event_type"] == EventType.END_EVENT
            ]
            self.assertEqual(len(end_events), 1)
            self.assertEqual(end_events[0].job_id, "job-5")
            self.assertEqual(end_events[0].status, TaskStatus.COMPLETED)

            publisher.published.clear()
            manager._planner.plan = AsyncMock(side_effect=RuntimeError("Planner failed"))
            with self.assertRaises(RuntimeError):
                await manager.run(job)

            error_events = [
                ErrorEvent.model_validate(p)
                for _, p in publisher.published
                if p["event_type"] == EventType.ERROR_EVENT
            ]
            self.assertEqual(len(error_events), 1)
            self.assertIn("Planner failed", error_events[0].error)

    async def test_job_manager_wires_event_streamer_to_develop_worker(self) -> None:
        config = RabbitMQConfig(
            connection_uri="amqp://localhost",
            job_queue_name="jobs",
            retry_delay_ms=1000,
            event_stream_queue_name="event-stream-queue",
        )
        job_manager = JobManager(rabbitmq_config=config, s3_client=MagicMock())
        streamer = EventStreamer(publisher=_InMemoryPublisher(), queue_name="event-stream-queue")
        job_manager.event_streamer = streamer

        worker = job_manager._get_worker(JobType.WEB_BUILDER_STORE_DEVELOP)
        self.assertIs(worker._agent_manager._event_streamer, streamer)
