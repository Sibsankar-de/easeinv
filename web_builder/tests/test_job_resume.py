import asyncio
from datetime import datetime, timedelta, timezone
import io
import subprocess
import tempfile
import unittest
import zipfile
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

from langchain_core.messages import AIMessage, HumanMessage
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.schema import CreateSchema, DropSchema

from src.agent_manager.graph_executor import GraphExecutionError
from src.agent_manager.manager import AgentManager
from src.agent_manager.schemas import (
    QuestionItem,
    ResultOutput,
    SkillName,
    VerificationResult,
    WorkflowNode,
    WorkflowPlan,
)
from src.config.postgres import get_postgres_config, get_postgres_engine
from src.llm.agent_session import get_current_agent_session
from src.schemas.job import (
    Job,
    JobPausedError,
    JobPayload,
    JobStatus,
    JobType,
    QuestionnaireRecord,
    StageRecord,
)
from src.db.repository import PostgresJobRepository
from src.services.workspace_checkpoint import WorkspaceCheckpoint
from src.settings import Settings
from tests.fakes import InMemoryJobRepository, InMemoryS3, LocalCommandExecutor

_STORE = "store-77"
_QUESTION = QuestionItem(
    question_id="style", question="Which style?", options=["Clean", "Bold"]
)
_DRAFT = f"web_stores/{_STORE}/draft/repository.zip"


def _git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t", "-C", str(repo), *args],
        check=True, capture_output=True, text=True,
    ).stdout


def _build_draft() -> bytes:
    with tempfile.TemporaryDirectory() as tmp:
        repo = Path(tmp)
        (repo / "design.md").write_text("design\n")
        (repo / "changelog.md").write_text("# Changelog\n")
        (repo / "page.tsx").write_text("old\n")
        (repo / ".gitignore").write_text("node_modules\n.env\n")
        _git(repo, "init")
        _git(repo, "add", "-A")
        _git(repo, "commit", "-m", "init")
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            for path in repo.rglob("*"):
                archive.write(path, path.relative_to(repo))
        return buffer.getvalue()


class _ScriptedLLM:
    """Edits files like the agents would, and fails the second worker as often as told."""

    def __init__(self, repo: Path, failures: int) -> None:
        self.repo = repo
        self.failures = failures
        self.calls: list[str] = []
        self.resumed_with: list[int] = []
        self.last_run = None
        self.asks_owner = False
        self.owner_answer: Any = None

    async def invoke_loop(
        self,
        messages: list[Any],
        output_schema: type,
        tools: Any = None,
        **_: Any,
    ) -> Any:
        session = get_current_agent_session()
        assert session is not None
        if output_schema is WorkflowPlan:
            self.calls.append("planner")
            if self.asks_owner:
                ask = next(tool for tool in tools if tool.name == "ask_questions")
                self.owner_answer = (await ask(questions=[_QUESTION])).result["answers"][0]
            return WorkflowPlan(
                nodes=[
                    WorkflowNode(
                        node_id=node_id, name=node_id, skill=SkillName.WEB_DEVELOPER,
                        work_context="w", input_context_keys=[], output_context_keys=[key],
                        depends_on=[],
                    )
                    for node_id, key in (("first", "one"), ("second", "two"))
                ]
            )
        if output_schema is VerificationResult:
            self.calls.append("verification")
            return VerificationResult()
        if output_schema is ResultOutput:
            self.calls.append("result")
            return ResultOutput(
                changelog_entry="- Pages", commit_message="feat: pages", user_message="Done"
            )

        node = "first" if "ID: first" in messages[1].content else "second"
        self.calls.append(node)
        if node == "first":
            (self.repo / "page.tsx").write_text("new\n")
            (self.repo / "logo.bin").write_bytes(bytes(range(256)))
            (self.repo / ".env").write_text("KEY=1\n")
            return {"one": "1", "summary": "- First"}

        self.resumed_with.append(len(session.messages))
        if not session.messages:
            session.messages.extend([HumanMessage(content="go"), AIMessage(content="step")])
            (self.repo / "half.tsx").write_text("half\n")
        if self.failures > 0:
            self.failures -= 1
            raise ConnectionError("provider down")
        assert (self.repo / "half.tsx").read_text() == "half\n"
        return {"two": "2", "summary": "- Second"}


class TestJobResume(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        self.workspace = Path(temp_dir.name).resolve()
        self.repo = self.workspace / _STORE / "repository"
        self.s3 = InMemoryS3()
        self.s3.objects[_DRAFT] = _build_draft()
        self.store = InMemoryJobRepository()
        self.job = Job(
            job_id="job-77", store_id=_STORE, type=JobType.WEB_BUILDER_STORE_DEVELOP,
            payload=JobPayload(prompt="Add pages"),
        )

    async def _attempt(self, llm: _ScriptedLLM) -> None:
        tool = MagicMock()
        await AgentManager(
            s3_client=self.s3,
            command_executor=LocalCommandExecutor(self.workspace),
            tools=[tool],
            job_repository=self.store,
            llm=llm,
            app_settings=Settings(
                WORKSPACE_DIR=str(self.workspace), STAGE_MAX_RETRIES=1,
                STAGE_RETRY_DELAY_SECONDS=0,
            ),
        ).run(self.job)

    def _wipe_workspace(self) -> None:
        subprocess.run(["rm", "-rf", str(self.workspace / _STORE)], check=True)

    def _read_draft(self) -> dict[str, bytes]:
        with zipfile.ZipFile(io.BytesIO(self.s3.objects[_DRAFT])) as archive:
            return {name: archive.read(name) for name in archive.namelist()}

    async def test_job_pauses_for_questions_and_continues_with_the_answer(self) -> None:
        llm = _ScriptedLLM(self.repo, failures=0)
        llm.asks_owner = True
        with self.assertRaises(JobPausedError):
            await self._attempt(llm)
        self.assertEqual(self.store.records["job-77"].status, JobStatus.WAITING)
        self.assertEqual(llm.calls, ["planner"])
        self._wipe_workspace()

        await self.store.record_answers(
            "job-77", [{"question_id": "style", "answer": "Bold"}]
        )
        publish = AsyncMock()
        self.assertEqual(await self.store.release_waiting_jobs(publish), 1)
        self.assertEqual(publish.call_args.args[0].payload.prompt, "Add pages")
        await self._attempt(llm)
        self.assertEqual(llm.owner_answer["selected_answer"], "Bold")
        self.assertEqual(self.store.records["job-77"].status, JobStatus.COMPLETED)

    async def test_job_continues_with_recommended_answer_after_the_wait(self) -> None:
        llm = _ScriptedLLM(self.repo, failures=0)
        llm.asks_owner = True
        with self.assertRaises(JobPausedError):
            await self._attempt(llm)
        self.store.questionnaires["job-77"].expires_at = datetime.now(timezone.utc)
        await self._attempt(llm)
        self.assertEqual(llm.owner_answer["selected_answer"], "Clean")
        self.assertEqual(llm.owner_answer["source"], "recommended_timeout")

    async def test_stage_is_retried_in_place(self) -> None:
        llm = _ScriptedLLM(self.repo, failures=1)
        await self._attempt(llm)
        self.assertEqual(
            llm.calls, ["planner", "first", "second", "second", "verification", "result"]
        )
        self.assertEqual(llm.resumed_with, [0, 2])

    async def test_next_attempt_continues_at_the_failed_stage(self) -> None:
        llm = _ScriptedLLM(self.repo, failures=2)
        with self.assertRaises(GraphExecutionError):
            await self._attempt(llm)
        self.assertEqual(self.job.stage, 3)
        self.assertEqual(self.store.records["job-77"].stages[3].status, JobStatus.FAILED)
        self._wipe_workspace()

        llm.calls.clear()
        await self._attempt(llm)

        self.assertEqual(llm.calls, ["second", "verification", "result"])
        self.assertEqual(llm.resumed_with[-1], 2)
        files = self._read_draft()
        self.assertEqual(files["page.tsx"], b"new\n")
        self.assertEqual(files["logo.bin"], bytes(range(256)))
        self.assertEqual(files["half.tsx"], b"half\n")
        self.assertIn(b"- Pages", files["changelog.md"])
        self.assertEqual(
            self.s3.objects[f"web_stores/{_STORE}/environments/development/.env"], b"KEY=1\n"
        )
        self.assertFalse([key for key in self.s3.objects if "checkpoints" in key])

    async def test_failed_save_does_not_run_any_agent_again(self) -> None:
        llm = _ScriptedLLM(self.repo, failures=0)
        upload = self.s3.upload_file
        self.s3.upload_file = MagicMock(side_effect=OSError("s3 down"))
        with self.assertRaises(OSError):
            await self._attempt(llm)
        self.s3.upload_file = upload
        self._wipe_workspace()

        llm.calls.clear()
        await self._attempt(llm)

        self.assertEqual(llm.calls, [])
        self.assertIn(b"- Pages", self._read_draft()["changelog.md"])
        self.assertEqual(_git(self.repo, "log", "-1", "--pretty=%s").strip(), "feat: pages")

    async def test_completed_job_is_not_run_again(self) -> None:
        llm = _ScriptedLLM(self.repo, failures=0)
        await self._attempt(llm)
        llm.calls.clear()
        await self._attempt(llm)
        self.assertEqual(llm.calls, [])

    async def test_changed_draft_starts_the_job_over(self) -> None:
        llm = _ScriptedLLM(self.repo, failures=2)
        with self.assertRaises(GraphExecutionError):
            await self._attempt(llm)
        self.store.records["job-77"].base_commit = "other"
        llm.calls.clear()
        await self._attempt(llm)
        self.assertEqual(llm.calls[0], "planner")

    async def test_checkpoint_does_not_follow_links_to_the_host(self) -> None:
        self.repo.mkdir(parents=True)
        (self.repo / "a").write_text("a")
        _git(self.repo, "init")
        _git(self.repo, "add", "-A")
        _git(self.repo, "commit", "-m", "init")
        secret = self.workspace / "secret"
        secret.write_text("host secret")
        (self.repo / ".env").symlink_to(secret)
        checkpoint = WorkspaceCheckpoint(self.s3, LocalCommandExecutor(self.workspace), "b")
        with self.assertRaises(Exception):
            await checkpoint.save(
                "j", _STORE, self.repo, _git(self.repo, "rev-parse", "HEAD").strip()
            )
        self.assertNotIn(b"host secret", self.s3.objects.values())


class TestPostgresJobRepository(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        # A schema of its own, because releasing jobs would affect real ones.
        schema = f"test_{uuid4().hex}"
        admin = get_postgres_engine()
        self.addAsyncCleanup(admin.dispose)
        try:
            async with admin.begin() as connection:
                await connection.execute(CreateSchema(schema))
        except OSError:
            self.skipTest("PostgreSQL is not running")

        async def drop_schema() -> None:
            async with admin.begin() as connection:
                await connection.execute(DropSchema(schema, cascade=True))

        self.addAsyncCleanup(drop_schema)
        self.store = PostgresJobRepository(
            create_async_engine(
                get_postgres_config().url,
                connect_args={"server_settings": {"search_path": schema}},
            )
        )
        self.addAsyncCleanup(self.store.close)
        await self.store.initialize()
        self.job = Job(
            job_id="job-1", store_id="store-test", type=JobType.WEB_BUILDER_STORE_DEVELOP
        )

    async def test_saves_and_reads_back_job_progress(self) -> None:
        job_id = self.job.job_id
        self.assertEqual((await self.store.open_job(self.job)).stages, {})
        await self.store.start_from_commit(job_id, "abc")
        failed = StageRecord(
            stage=1, name="planner", status=JobStatus.FAILED,
            messages=[{"type": "human", "data": {"content": "nul \x00"}}], error="boom",
        )
        await self.store.save_stage(job_id, failed)

        record = await self.store.open_job(self.job)
        self.assertEqual(record.status, JobStatus.FAILED)
        self.assertEqual(record.base_commit, "abc")
        self.assertEqual(record.stages, {1: failed})

        done = failed.model_copy(update={"status": JobStatus.COMPLETED, "output": [1]})
        await self.store.save_stage(job_id, done)
        await self.store.complete_job(job_id)
        record = await self.store.open_job(self.job)
        self.assertEqual(record.status, JobStatus.COMPLETED)
        self.assertEqual(record.stages[1].output, [1])
        self.assertEqual(record.stages[1].messages, [])

        await self.store.start_from_commit(job_id, "def")
        self.assertEqual((await self.store.open_job(self.job)).stages, {})

    async def test_questionnaire_is_asked_and_continued_once(self) -> None:
        job_id = self.job.job_id
        await self.store.open_job(self.job)
        record = QuestionnaireRecord(
            job_id=job_id, questionnaire_id="q-1", job=self.job, questions=[{"id": 1}],
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )
        self.assertEqual(await self.store.open_questionnaire(record), record)
        again = record.model_copy(update={"questionnaire_id": "q-2"})
        self.assertEqual(await self.store.open_questionnaire(again), record)

        published: list[str] = []

        async def publish(job: Job) -> None:
            published.append(job.job_id)

        async def fail(_: Job) -> None:
            raise ConnectionError("broker down")

        self.assertTrue(await self.store.record_answers(job_id, [{"a": 1}]))
        self.assertFalse(await self.store.record_answers(job_id, [{"a": 2}]))
        saved = await self.store.open_questionnaire(again)
        self.assertEqual(saved.answers, [{"a": 1}])
        await self.store.release_waiting_jobs(publish)
        self.assertNotIn(job_id, published)

        await self.store.save_stage(
            job_id, StageRecord(stage=1, name="planner", status=JobStatus.WAITING)
        )
        with self.assertRaises(ConnectionError):
            await self.store.release_waiting_jobs(fail)
        await asyncio.gather(
            *(self.store.release_waiting_jobs(publish) for _ in range(5))
        )
        self.assertEqual(published.count(job_id), 1)


if __name__ == "__main__":
    unittest.main()
