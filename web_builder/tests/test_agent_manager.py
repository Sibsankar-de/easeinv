import io
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

from botocore.exceptions import ClientError

from src.agent_manager.manager import AgentManager, AgentManagerError
from src.agent_manager.schemas import (
    GraphExecutionResult,
    PlanResult,
    ResultOutput,
    StoreContext,
    VerificationResult,
)
from src.prompt.loader import PromptLoader
from src.schemas.job import Job, JobPayload, JobType
from src.services.command_execution import CommandExecutionResult
from src.settings import Settings
from src.utils.store import remove_external_symlinks
from tests.fakes import InMemoryJobRepository, build_task


def _build_zip_bytes(files: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, content in files.items():
            archive.writestr(name, content)
    return buffer.getvalue()


def _fake_executor() -> AsyncMock:
    executor = AsyncMock()
    executor.execute.return_value = CommandExecutionResult(
        exit_code=0, stdout="", stderr=""
    )
    return executor


class TestAgentManager(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.workspace_dir = Path(self.temp_dir.name)
        self.settings = Settings(
            WORKSPACE_DIR=str(self.workspace_dir),
            S3_BUCKET_NAME="test-bucket",
            OPENROUTER_API_KEY="test-key",
            OPENROUTER_MODEL="test-model",
        )
        self.s3_client = MagicMock()
        self.manager = AgentManager(
            s3_client=self.s3_client,
            command_executor=_fake_executor(),
            tools=[MagicMock()],
            job_repository=InMemoryJobRepository(),
            llm=MagicMock(),
            app_settings=self.settings,
        )

    async def asyncTearDown(self) -> None:
        self.temp_dir.cleanup()

    async def test_setup_workspace_copies_env_from_s3(self) -> None:
        repo_zip = _build_zip_bytes({"package.json": b'{"name": "store"}'})

        def fake_download(Bucket: str, Key: str, Fileobj: io.BytesIO) -> None:
            if Key == "web_stores/store-100/draft/repository.zip":
                Fileobj.write(repo_zip)
            elif Key == "web_stores/store-100/environments/development/.env":
                Fileobj.write(b"API_URL=http://localhost:3000\n")
            else:
                raise AssertionError(f"Unexpected S3 key: {Key}")

        self.s3_client.download_fileobj.side_effect = fake_download

        await self.manager._setup_workspace("store-100")

        repo_dir = self.workspace_dir / "store-100" / "repository"
        self.assertTrue((repo_dir / "package.json").exists())
        self.assertEqual(
            (repo_dir / ".env").read_text(encoding="utf-8"),
            "API_URL=http://localhost:3000\n",
        )

    async def test_setup_workspace_handles_missing_env_in_s3(self) -> None:
        repo_zip = _build_zip_bytes({"package.json": b'{"name": "store"}'})

        def fake_download(Bucket: str, Key: str, Fileobj: io.BytesIO) -> None:
            if Key == "web_stores/store-101/draft/repository.zip":
                Fileobj.write(repo_zip)
            elif Key == "web_stores/store-101/environments/development/.env":
                raise ClientError(
                    {"Error": {"Code": "NoSuchKey", "Message": "Not found"}},
                    "GetObject",
                )

        self.s3_client.download_fileobj.side_effect = fake_download

        await self.manager._setup_workspace("store-101")

        repo_dir = self.workspace_dir / "store-101" / "repository"
        self.assertTrue((repo_dir / "package.json").exists())
        self.assertFalse((repo_dir / ".env").exists())

    async def test_requires_tools(self) -> None:
        with self.assertRaises(AgentManagerError):
            AgentManager(
                s3_client=self.s3_client,
                command_executor=_fake_executor(),
                tools=[],
                job_repository=InMemoryJobRepository(),
                llm=MagicMock(),
            )

    def test_links_that_leave_the_repository_are_removed(self) -> None:
        repo_dir = self.workspace_dir / "repository"
        repo_dir.mkdir()
        (repo_dir / "a.txt").write_text("a", encoding="utf-8")
        (repo_dir / "inner").symlink_to("a.txt")
        (repo_dir / "outer").symlink_to("/etc")

        remove_external_symlinks(repo_dir)

        self.assertTrue((repo_dir / "inner").is_symlink())
        self.assertFalse((repo_dir / "outer").is_symlink())

    async def test_context_uses_the_common_architecture_guide(self) -> None:
        repo_dir = self.workspace_dir / "store-150" / "repository"
        repo_dir.mkdir(parents=True)
        (repo_dir / "design.md").write_text("design", encoding="utf-8")
        (repo_dir / "changelog.md").write_text("changelog", encoding="utf-8")

        context = await self.manager._context_builder.build("store-150", "Add a banner")
        guide = PromptLoader.load("store-architecture.md")

        self.assertEqual(context.architecture, guide)
        self.assertIn(
            guide, self.manager._verification_manager._build_system_message(context)
        )
        self.assertIn(guide, self.manager._planner._build_system_message(context))

    async def test_run_updates_env_in_s3_and_excludes_from_zip(self) -> None:
        repo_zip = _build_zip_bytes(
            {
                "design.md": b"design",
                "changelog.md": b"changelog",
            }
        )

        def fake_download(Bucket: str, Key: str, Fileobj: io.BytesIO) -> None:
            if Key == "web_stores/store-200/draft/repository.zip":
                Fileobj.write(repo_zip)
            elif Key == "web_stores/store-200/environments/development/.env":
                Fileobj.write(b"INITIAL=1\n")

        self.s3_client.download_fileobj.side_effect = fake_download

        repo_dir = self.workspace_dir / "store-200" / "repository"

        async def fake_execute(plan_result: object, store_id: str) -> GraphExecutionResult:
            env_file = repo_dir / ".env"
            self.assertEqual(env_file.read_text(encoding="utf-8"), "INITIAL=1\n")
            env_file.write_text("INITIAL=1\nUPDATED=2\n", encoding="utf-8")
            return GraphExecutionResult(final_state={}, task_list=[])

        self.manager._context_builder.build = AsyncMock(
            return_value=StoreContext(
                store_id="store-200",
                prompt="Update env",
                design="design",
                changelog="changelog",
                architecture="arch",
                agent_guidelines="guidelines",
            )
        )
        self.manager._planner.plan = AsyncMock(
            return_value=PlanResult(graph=None, task_list=[build_task()])
        )
        self.manager._graph_executor.execute = AsyncMock(side_effect=fake_execute)
        self.manager._verification_manager.verify = AsyncMock(
            return_value=VerificationResult(passed=True)
        )
        self.manager._result_manager.finalize = AsyncMock(
            return_value=ResultOutput(changelog_entry="- Done", user_message="Done.")
        )

        job = Job(
            job_id="job-200",
            store_id="store-200",
            type=JobType.WEB_BUILDER_STORE_DEVELOP,
            payload=JobPayload(prompt="Update env"),
        )
        await self.manager.run(job)

        self.s3_client.put_object.assert_any_call(
            Bucket="test-bucket",
            Key="web_stores/store-200/environments/development/.env",
            Body=b"INITIAL=1\nUPDATED=2\n",
        )
        self.assertFalse((repo_dir / ".env").exists())

        zip_path = self.workspace_dir / "store-200" / "repository.zip"
        self.assertTrue(zip_path.exists())
        self.s3_client.upload_file.assert_called_once_with(
            Filename=str(zip_path),
            Bucket="test-bucket",
            Key="web_stores/store-200/draft/repository.zip",
        )
        with zipfile.ZipFile(zip_path, "r") as archive:
            self.assertNotIn(".env", archive.namelist())
            self.assertIn("design.md", archive.namelist())

    async def test_run_keeps_worker_statements_in_memory_during_job_run(self) -> None:
        repo_zip = _build_zip_bytes({"package.json": b"{}"})

        def fake_download(Bucket: str, Key: str, Fileobj: io.BytesIO) -> None:
            if Key == "web_stores/store-300/draft/repository.zip":
                Fileobj.write(repo_zip)
            elif Key == "web_stores/store-300/environments/development/.env":
                raise ClientError(
                    {"Error": {"Code": "NoSuchKey", "Message": "Not found"}},
                    "GetObject",
                )

        self.s3_client.download_fileobj.side_effect = fake_download

        context = StoreContext(
            store_id="store-300",
            prompt="Build footer",
            design="design",
            changelog="changelog",
            architecture="arch",
            agent_guidelines="guidelines",
        )
        self.manager._context_builder.build = AsyncMock(return_value=context)
        self.manager._planner.plan = AsyncMock(
            return_value=PlanResult(graph=None, task_list=[build_task()])
        )
        self.manager._graph_executor.execute = AsyncMock(
            return_value=GraphExecutionResult(
                final_state={},
                task_list=[],
                worker_statements=["- Added `Footer.tsx`", "- Styled footer links"],
            )
        )
        call_order: list[str] = []

        async def spy_verify(**kwargs: object) -> VerificationResult:
            call_order.append("verify")
            return VerificationResult(passed=True)

        async def spy_finalize(**kwargs: object) -> ResultOutput:
            call_order.append("finalize")
            return ResultOutput(changelog_entry="- Done", user_message="Done.")

        self.manager._verification_manager.verify = AsyncMock(side_effect=spy_verify)
        self.manager._result_manager.finalize = AsyncMock(side_effect=spy_finalize)

        observed_during_save: list[str] = []
        original_save = self.manager._save_workspace

        async def spy_save(store_id: str) -> None:
            observed_during_save.extend(self.manager.get_job_statements("job-300"))
            await original_save(store_id)

        self.manager._save_workspace = spy_save  # type: ignore[method-assign]

        job = Job(
            job_id="job-300",
            store_id="store-300",
            type=JobType.WEB_BUILDER_STORE_DEVELOP,
            payload=JobPayload(prompt="Build footer"),
        )
        result = await self.manager.run(job)

        self.assertEqual(
            observed_during_save,
            ["- Added `Footer.tsx`", "- Styled footer links"],
        )
        self.assertEqual(
            result.worker_statements,
            ["- Added `Footer.tsx`", "- Styled footer links"],
        )
        self.manager._verification_manager.verify.assert_awaited_once_with(
            context=context,
            worker_statements=["- Added `Footer.tsx`", "- Styled footer links"],
        )
        self.manager._result_manager.finalize.assert_awaited_once_with(
            context=context,
            worker_statements=["- Added `Footer.tsx`", "- Styled footer links"],
        )
        self.assertEqual(call_order, ["verify", "finalize"])
        self.assertEqual(self.manager.get_job_statements("job-300"), [])


if __name__ == "__main__":
    unittest.main()
