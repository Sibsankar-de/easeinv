import json
import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock, call

import httpx

from src.schemas.job import Job, JobPayload, JobType
from src.services.command_execution import (
    CommandExecutionManager,
    CommandExecutionResult,
)
from src.services.store_init_manager import StoreInitError, StoreInitManager
from src.settings import Settings
from src.workers.init_worker import StoreInitWorker


class MockCommandExecutionManager(CommandExecutionManager):
    def __init__(self, exit_code: int = 0, stderr: str = "") -> None:
        self.exit_code: int = exit_code
        self.stderr: str = stderr
        self.executed_commands: list[
            tuple[str | list[str], Path | str | None, str | None]
        ] = []
        self.created_users: list[str] = []

    async def create_store_user(self, store_id: str) -> None:
        self.created_users.append(store_id)

    async def remove_store_workspace(self, store_id: str) -> None:
        pass

    async def execute(
        self,
        command: str | list[str],
        cwd: Path | str | None = None,
        store_id: str | None = None,
    ) -> CommandExecutionResult:
        self.executed_commands.append((command, cwd, store_id))

        if isinstance(command, list):
            if len(command) >= 3 and command[0] == "git" and command[1] == "clone":
                target_dir = Path(cwd) / command[-1] if cwd else Path(command[-1])
                target_dir.mkdir(parents=True, exist_ok=True)
            elif (
                len(command) >= 4
                and command[0] == "git"
                and command[1] == "sparse-checkout"
            ):
                template_name = command[3]
                target_template = (
                    Path(cwd) / template_name if cwd else Path(template_name)
                )
                target_template.mkdir(parents=True, exist_ok=True)
                (target_template / "package.json").write_text('{"name": "template"}')
                stale_git = target_template / ".git"
                stale_git.mkdir(parents=True, exist_ok=True)
                (stale_git / "config").write_text("[core]")
                ignored_dir = target_template / "node_modules"
                ignored_dir.mkdir(parents=True, exist_ok=True)
                (ignored_dir / "dummy.txt").write_text("ignored")
            elif command == ["git", "clean", "-fdX"] and cwd:
                ignored_dir = Path(cwd) / "node_modules"
                if ignored_dir.exists():
                    shutil.rmtree(ignored_dir)

        return CommandExecutionResult(
            exit_code=self.exit_code,
            stdout="success",
            stderr=self.stderr,
        )


def _mock_store_key_client(
    captured: dict[str, Any] | None = None,
    status_code: int = 201,
    key: str = "sk_store_test_key",
) -> httpx.AsyncClient:
    def handler(request: httpx.Request) -> httpx.Response:
        if captured is not None:
            captured["method"] = request.method
            captured["url"] = str(request.url)
            captured["auth"] = request.headers.get("authorization")
            captured["body"] = (
                json.loads(request.content.decode("utf-8"))
                if request.content
                else None
            )
        if status_code >= 400:
            return httpx.Response(
                status_code,
                json={"statusCode": status_code, "message": "Worker access required"},
            )
        return httpx.Response(
            status_code,
            json={
                "statuscode": status_code,
                "data": {"storeId": "200", "key": key},
                "messege": "Store key created.",
                "success": True,
            },
        )

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


class TestStoreInitWorker(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.workspace_dir = Path(self.temp_dir.name)
        self.settings = Settings(
            STARTER_REPO_URL="https://github.com/Sibsankar-de/easeinv.git",
            STARTER_TEMPLATE_DIR="store_web_builder_template_01",
            WORKSPACE_DIR=str(self.workspace_dir),
            S3_BUCKET_NAME="test-bucket",
            EASEINV_API_URL="http://localhost:4000/",
            EASEINV_WORKER_AUTH_TOKEN="worker-token",
        )
        self.command_executor = MockCommandExecutionManager()
        self.s3_client = MagicMock()
        self.captured_request: dict[str, Any] = {}
        self.http_client = _mock_store_key_client(self.captured_request)
        self.worker = StoreInitWorker(
            command_executor=self.command_executor,
            s3_client=self.s3_client,
            http_client=self.http_client,
            app_settings=self.settings,
        )

    async def test_end_event_emitted_only_after_successful_init(self) -> None:
        streamer = MagicMock()
        streamer.emit_end_event = AsyncMock()
        worker = StoreInitWorker(
            command_executor=self.command_executor,
            s3_client=self.s3_client,
            http_client=self.http_client,
            app_settings=self.settings,
            event_streamer=streamer,
        )
        job = Job(
            job_id="job-end",
            store_id="store-end",
            type=JobType.WEB_BUILDER_STORE_INIT,
        )
        worker._store_init_manager.init_store = AsyncMock(
            side_effect=StoreInitError("failed")
        )
        with self.assertRaises(StoreInitError):
            await worker.execute(job)
        streamer.emit_end_event.assert_not_awaited()

        worker._store_init_manager.init_store = AsyncMock()
        await worker.execute(job)
        streamer.emit_end_event.assert_awaited_once()
        self.assertEqual(
            streamer.emit_end_event.call_args.kwargs["job_id"], "job-end"
        )

    async def asyncTearDown(self) -> None:
        await self.http_client.aclose()
        self.temp_dir.cleanup()

    async def test_missing_required_settings_raise(self) -> None:
        cases = [
            ("STARTER_REPO_URL", {"STARTER_REPO_URL": ""}),
            ("EASEINV_API_URL", {"EASEINV_API_URL": ""}),
            ("EASEINV_WORKER_AUTH_TOKEN", {"EASEINV_WORKER_AUTH_TOKEN": ""}),
        ]
        job = Job(
            job_id="job-1",
            store_id="store-100",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Create store"),
        )
        for expected, override in cases:
            bad_settings = self.settings.model_copy(update=override)
            worker = StoreInitWorker(
                command_executor=self.command_executor,
                s3_client=self.s3_client,
                http_client=self.http_client,
                app_settings=bad_settings,
            )
            with self.assertRaises(StoreInitError) as ctx:
                await worker.execute(job)
            self.assertIn(f"{expected} is not configured", str(ctx.exception))

    async def test_successful_sparse_clone_init_flow_and_store_key(self) -> None:
        job = Job(
            job_id="job-2",
            store_id="store-200",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Test Store"),
        )

        await self.worker.execute(job)

        self.assertIn("store-200", self.command_executor.created_users)
        self.assertEqual(len(self.command_executor.executed_commands), 6)
        for _, _, store_id in self.command_executor.executed_commands:
            self.assertEqual(store_id, "store-200")

        self.assertEqual(self.captured_request["method"], "POST")
        self.assertEqual(
            self.captured_request["url"],
            "http://localhost:4000/backend/api/v1/worker/store-keys/200",
        )
        self.assertEqual(self.captured_request["auth"], "Bearer worker-token")
        self.assertEqual(
            self.captured_request["body"], {"environment": "DEVELOPMENT"}
        )

        store_dir = self.workspace_dir / "store-200"
        self.assertFalse((store_dir / "easeinv").exists())

        repo_dir = store_dir / "repository"
        self.assertTrue(repo_dir.exists())
        self.assertTrue((repo_dir / "package.json").exists())
        self.assertFalse((repo_dir / "node_modules").exists())
        self.assertFalse((repo_dir / ".env").exists())

        dev_env_path = store_dir / "environments" / "development" / ".env"
        prod_env_path = store_dir / "environments" / "production" / ".env"
        self.assertTrue(dev_env_path.is_file())
        self.assertTrue(prod_env_path.is_file())
        expected_dev_env = (
            "EASEINV_API_URL=http://localhost:4000\n"
            "STORE_API_KEY=sk_store_test_key\n"
        )
        self.assertEqual(dev_env_path.read_text(encoding="utf-8"), expected_dev_env)
        self.assertEqual(prod_env_path.read_bytes(), b"")

        zip_path = store_dir / "repository.zip"
        self.assertTrue(zip_path.exists())

        self.s3_client.upload_file.assert_called_once_with(
            Filename=str(zip_path),
            Bucket="test-bucket",
            Key="web_stores/store-200/draft/repository.zip",
        )
        self.s3_client.put_object.assert_has_calls(
            [
                call(
                    Bucket="test-bucket",
                    Key="web_stores/store-200/environments/development/.env",
                    Body=expected_dev_env.encode("utf-8"),
                ),
                call(
                    Bucket="test-bucket",
                    Key="web_stores/store-200/environments/production/.env",
                    Body=b"",
                ),
            ]
        )

    async def test_template_env_preserved_and_excluded_from_zip(self) -> None:
        class EnvTemplateExecutor(MockCommandExecutionManager):
            async def execute(
                self,
                command: str | list[str],
                cwd: Path | str | None = None,
                store_id: str | None = None,
            ) -> CommandExecutionResult:
                result = await super().execute(command, cwd, store_id)
                if (
                    isinstance(command, list)
                    and len(command) >= 4
                    and command[0] == "git"
                    and command[1] == "sparse-checkout"
                ):
                    template_dir = Path(cwd) / command[3] if cwd else Path(command[3])
                    (template_dir / ".env").write_text(
                        "PORT=3000\nSTORE_API_KEY=old_key\n", encoding="utf-8"
                    )
                return result

        manager = StoreInitManager(
            command_executor=EnvTemplateExecutor(),
            s3_client=self.s3_client,
            http_client=self.http_client,
            app_settings=self.settings,
        )
        job = Job(
            job_id="job-env",
            store_id="store-210",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Test Env"),
        )

        await manager.init_store(job)

        expected_dev_env = (
            "PORT=3000\n"
            "EASEINV_API_URL=http://localhost:4000\n"
            "STORE_API_KEY=sk_store_test_key\n"
        )
        store_dir = self.workspace_dir / "store-210"
        dev_env_path = store_dir / "environments" / "development" / ".env"
        self.assertEqual(dev_env_path.read_text(encoding="utf-8"), expected_dev_env)

        self.s3_client.put_object.assert_has_calls(
            [
                call(
                    Bucket="test-bucket",
                    Key="web_stores/store-210/environments/development/.env",
                    Body=expected_dev_env.encode("utf-8"),
                ),
                call(
                    Bucket="test-bucket",
                    Key="web_stores/store-210/environments/production/.env",
                    Body=b"",
                ),
            ]
        )

        repo_dir = store_dir / "repository"
        self.assertFalse((repo_dir / ".env").exists())

        zip_path = store_dir / "repository.zip"
        with zipfile.ZipFile(zip_path, "r") as archive:
            self.assertNotIn(".env", archive.namelist())
            self.assertIn("package.json", archive.namelist())

    async def test_store_key_api_error_raises(self) -> None:
        async with _mock_store_key_client(status_code=403) as failing_client:
            worker = StoreInitWorker(
                command_executor=self.command_executor,
                s3_client=self.s3_client,
                http_client=failing_client,
                app_settings=self.settings,
            )
            job = Job(
                job_id="job-key-err",
                store_id="store-220",
                type=JobType.WEB_BUILDER_STORE_INIT,
                payload=JobPayload(prompt="Test Error"),
            )
            with self.assertRaisesRegex(StoreInitError, "Worker access required"):
                await worker.execute(job)

    async def test_custom_git_user_applied(self) -> None:
        custom_settings = self.settings.model_copy(
            update={"GIT_USER": "custom_author"}
        )
        worker = StoreInitWorker(
            command_executor=self.command_executor,
            s3_client=self.s3_client,
            http_client=self.http_client,
            app_settings=custom_settings,
        )
        job = Job(
            job_id="job-custom-user",
            store_id="store-250",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Test custom user"),
        )
        await worker.execute(job)

        commit_cmd = self.command_executor.executed_commands[4][0]
        self.assertIn("user.name=custom_author", commit_cmd)
        self.assertIn("user.email=custom_author", commit_cmd)

    async def test_clone_failure_raises(self) -> None:
        failing_executor = MockCommandExecutionManager(
            exit_code=1, stderr="Repository not found"
        )
        worker = StoreInitWorker(
            command_executor=failing_executor,
            s3_client=self.s3_client,
            http_client=self.http_client,
            app_settings=self.settings,
        )
        job = Job(
            job_id="job-3",
            store_id="store-300",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Test Store"),
        )

        with self.assertRaises(StoreInitError) as ctx:
            await worker.execute(job)
        self.assertIn("git clone failed", str(ctx.exception))

    async def test_sparse_checkout_failure_raises(self) -> None:
        class SparseFailingExecutor(MockCommandExecutionManager):
            async def execute(
                self,
                command: str | list[str],
                cwd: Path | str | None = None,
                store_id: str | None = None,
            ) -> CommandExecutionResult:
                self.executed_commands.append((command, cwd, store_id))
                if isinstance(command, list) and "sparse-checkout" in command:
                    return CommandExecutionResult(
                        exit_code=1, stdout="", stderr="sparse checkout failed"
                    )
                return await super().execute(command, cwd, store_id)

        worker = StoreInitWorker(
            command_executor=SparseFailingExecutor(),
            s3_client=self.s3_client,
            http_client=self.http_client,
            app_settings=self.settings,
        )
        job = Job(
            job_id="job-4",
            store_id="store-400",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Test Store"),
        )

        with self.assertRaises(StoreInitError) as ctx:
            await worker.execute(job)
        self.assertIn("git sparse-checkout failed", str(ctx.exception))

    async def test_clean_failure_raises(self) -> None:
        class CleanFailingExecutor(MockCommandExecutionManager):
            async def execute(
                self,
                command: str | list[str],
                cwd: Path | str | None = None,
                store_id: str | None = None,
            ) -> CommandExecutionResult:
                self.executed_commands.append((command, cwd, store_id))
                if isinstance(command, list) and command == ["git", "clean", "-fdX"]:
                    return CommandExecutionResult(
                        exit_code=1, stdout="", stderr="git clean failed"
                    )
                return await super().execute(command, cwd, store_id)

        worker = StoreInitWorker(
            command_executor=CleanFailingExecutor(),
            s3_client=self.s3_client,
            http_client=self.http_client,
            app_settings=self.settings,
        )
        job = Job(
            job_id="job-5",
            store_id="store-500",
            type=JobType.WEB_BUILDER_STORE_INIT,
            payload=JobPayload(prompt="Test Store"),
        )

        with self.assertRaises(StoreInitError) as ctx:
            await worker.execute(job)
        self.assertIn("git clean failed", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
