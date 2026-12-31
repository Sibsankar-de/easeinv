from collections.abc import Sequence
from datetime import datetime, timedelta, timezone
from functools import partial
import io
from pathlib import Path
import shutil
from uuid import uuid4
import zipfile

from botocore.client import BaseClient
from botocore.exceptions import BotoCoreError, ClientError

from src.agent_manager.context_builder import ContextBuilder
from src.agent_manager.event_streamer import EventStreamer
from src.agent_manager.graph_executor import GraphExecutor
from src.agent_manager.planner import Planner
from src.agent_manager.result_manager import ResultManager
from src.agent_manager.schemas import (
    GraphExecutionResult,
    JobRunState,
    QuestionItem,
    ResultOutput,
    StoreContext,
    Task,
    TaskStatus,
    VerificationResult,
)
from src.agent_manager.stage_runner import (
    FIRST_WORKER_STAGE,
    PLANNER_STAGE,
    StageRunner,
    stage_runner_context,
)
from src.agent_manager.tracking import RunTracker, run_tracker_context
from src.agent_manager.verification_manager import VerificationManager
from src.llm.openrouter import OpenRouterLLM, get_openrouter_llm
from src.schemas.job import (
    Job,
    JobPausedError,
    JobRecord,
    JobStatus,
    QuestionnaireRecord,
)
from src.services.command_execution import CommandExecutionManager
from src.db.repository import JobRepository
from src.services.workspace_checkpoint import (
    WorkspaceCheckpoint,
    WorkspaceCheckpointError,
)
from src.settings import Settings, settings
from src.tools.base import BaseTool
from src.tools.create_zip import CreateZipTool
from src.tools.git import GitTool
from src.utils.logger import get_logger
from src.utils.store import (
    StoreEnvironment,
    get_store_env_s3_key,
    get_store_s3_key,
    move_env_to_s3,
    remove_external_symlinks,
    resolve_repo_dir,
)

logger = get_logger(__name__)


class AgentManagerError(Exception):
    pass


class AgentManager:
    def __init__(
        self,
        s3_client: BaseClient,
        command_executor: CommandExecutionManager,
        tools: Sequence[BaseTool],
        job_repository: JobRepository,
        llm: OpenRouterLLM | None = None,
        zip_tool: CreateZipTool | None = None,
        git_tool: GitTool | None = None,
        app_settings: Settings = settings,
        event_streamer: EventStreamer | None = None,
    ) -> None:
        if not tools:
            raise AgentManagerError("AgentManager needs tools to change a store")
        self._s3_client = s3_client
        self._command_executor = command_executor
        self._settings = app_settings
        self._job_repository = job_repository
        self._checkpoint = WorkspaceCheckpoint(
            s3_client=s3_client,
            command_executor=command_executor,
            bucket=app_settings.S3_BUCKET_NAME,
        )
        self._event_streamer = event_streamer
        self._llm = llm if llm is not None else get_openrouter_llm(app_settings)
        self._git_tool = (
            git_tool if git_tool is not None else GitTool(command_executor)
        )
        self._context_builder = ContextBuilder(app_settings=app_settings)
        self._planner = Planner(llm=self._llm, tools=tools)
        self._graph_executor = GraphExecutor()
        self._verification_manager = VerificationManager(
            llm=self._llm,
            tools=tools,
            git_tool=self._git_tool,
            app_settings=app_settings,
        )
        self._result_manager = ResultManager(
            llm=self._llm,
            git_tool=self._git_tool,
            app_settings=app_settings,
        )
        self._zip_tool = zip_tool if zip_tool is not None else CreateZipTool()
        self._job_statements: dict[str, list[str]] = {}
        self._run_states: dict[str, JobRunState] = {}
        self._run_states_by_id: dict[str, JobRunState] = {}

    def get_job_statements(self, job_id: str) -> list[str]:
        return list(self._job_statements.get(job_id, []))

    def get_job_run_state(self, job_id: str) -> JobRunState | None:
        return self._run_states.get(job_id)

    def get_run_state(self, run_id: str) -> JobRunState | None:
        return self._run_states_by_id.get(run_id)

    async def run(self, job: Job) -> GraphExecutionResult:
        tracker = RunTracker(
            job_id=job.job_id,
            store_id=job.store_id,
            event_streamer=self._event_streamer,
        )
        self._job_statements[job.job_id] = []
        self._run_states[job.job_id] = tracker.state
        self._run_states_by_id[tracker.run_id] = tracker.state
        logger.info(
            f"Starting job run {tracker.run_id} for job {job.job_id} (store {job.store_id})"
        )
        try:
            with run_tracker_context(tracker):
                record = await self._job_repository.open_job(job)
                if record.status == JobStatus.COMPLETED:
                    # A message is delivered again when its acknowledgement was lost.
                    logger.info(f"Job {job.job_id} is already completed")
                    result = GraphExecutionResult(run_id=tracker.run_id)
                else:
                    result = await self._run_stages(job, record, tracker)
                tracker.complete()
                await tracker.emit_end_event(
                    status=TaskStatus.COMPLETED,
                    message=f"Completed job run {tracker.run_id} for job {job.job_id}",
                )
                logger.info(
                    f"Completed job run {tracker.run_id} for job {job.job_id}"
                )
                return result
        except JobPausedError as pause:
            logger.info(f"{pause} (job run {tracker.run_id})")
            raise
        except Exception as error:
            tracker.fail()
            await tracker.emit_error_event(error=str(error))
            logger.warning(
                f"Failed job run {tracker.run_id} for job {job.job_id} "
                f"at stage {job.stage}"
            )
            raise
        finally:
            self._job_statements.pop(job.job_id, None)

    async def _run_stages(
        self, job: Job, record: JobRecord, tracker: RunTracker
    ) -> GraphExecutionResult:
        repo_dir = resolve_repo_dir(job.store_id, self._settings.WORKSPACE_DIR)
        base_commit = await self._prepare_workspace(job, record, repo_dir)
        context = await self._context_builder.build(job.store_id, job.payload.prompt)
        runner = StageRunner(
            job=job,
            record=record,
            job_repository=self._job_repository,
            save_workspace=lambda: self._checkpoint.save(
                job.job_id, job.store_id, repo_dir, base_commit
            ),
            max_retries=self._settings.STAGE_MAX_RETRIES,
            retry_delay_seconds=self._settings.STAGE_RETRY_DELAY_SECONDS,
        )
        with stage_runner_context(runner):
            tasks = await runner.run(
                PLANNER_STAGE, "planner", list[Task], lambda: self._plan_tasks(job, context)
            )
            for stage, task in enumerate(tasks, start=FIRST_WORKER_STAGE):
                if runner.is_completed(stage):
                    task.status = TaskStatus.COMPLETED
                    task.completed = True
            tracker.set_tasks(tasks)
            await tracker.emit_task_event()
            result = await self._graph_executor.execute(
                self._planner.build_plan(context, tasks), store_id=job.store_id
            )
        if not result.run_id:
            result.run_id = tracker.run_id
        self._job_statements[job.job_id] = list(result.worker_statements)

        verification_stage = FIRST_WORKER_STAGE + len(tasks)
        await runner.run(
            verification_stage,
            "verification",
            VerificationResult | None,
            lambda: self._verification_manager.verify(
                context=context,
                worker_statements=self.get_job_statements(job.job_id),
            ),
        )
        output: ResultOutput = await runner.run(
            verification_stage + 1,
            "result",
            ResultOutput,
            lambda: self._result_manager.finalize(
                context=context,
                worker_statements=self.get_job_statements(job.job_id),
            ),
        )
        await runner.run(
            verification_stage + 2,
            "save",
            None,
            lambda: self._commit_and_save(job.store_id, output.commit_message),
        )
        await self._job_repository.complete_job(job.job_id)
        try:
            self._checkpoint.delete(job.job_id, job.store_id)
        except WorkspaceCheckpointError as error:
            logger.warning(str(error))
        return result

    async def _plan_tasks(self, job: Job, context: StoreContext) -> list[Task]:
        plan_result = await self._planner.plan(
            context, partial(self._open_questionnaire, job)
        )
        return plan_result.task_list

    async def _open_questionnaire(
        self, job: Job, questions: list[QuestionItem]
    ) -> QuestionnaireRecord:
        timeout = timedelta(seconds=self._settings.PLANNER_QUESTION_TIMEOUT_SECONDS)
        return await self._job_repository.open_questionnaire(
            QuestionnaireRecord(
                job_id=job.job_id,
                questionnaire_id=str(uuid4()),
                job=job,
                questions=[question.model_dump() for question in questions],
                expires_at=datetime.now(timezone.utc) + timeout,
            )
        )

    async def _commit_and_save(self, store_id: str, commit_message: str) -> None:
        await self._result_manager.commit(store_id, commit_message)
        await self._save_workspace(store_id)

    async def _prepare_workspace(
        self, job: Job, record: JobRecord, repo_dir: Path
    ) -> str:
        """Sets up the draft of the store with the changes of the job's completed stages."""
        await self._setup_workspace(job.store_id)
        base_commit = await self._git_tool.get_head(repo_dir)
        if record.stages:
            if record.base_commit == base_commit:
                try:
                    await self._checkpoint.restore(job.job_id, job.store_id, repo_dir)
                    logger.info(
                        f"Restored job {job.job_id} with {len(record.stages)} saved stage(s)"
                    )
                    return base_commit
                except WorkspaceCheckpointError as error:
                    logger.warning(f"Checkpoint of job {job.job_id} is unusable: {error}")
                    await self._setup_workspace(job.store_id)
            else:
                logger.warning(
                    f"The draft of store {job.store_id} changed since job {job.job_id} "
                    "started, so the job starts over"
                )
            record.stages.clear()
        await self._job_repository.start_from_commit(job.job_id, base_commit)
        return base_commit

    async def _setup_workspace(self, store_id: str) -> None:
        repo_dir = resolve_repo_dir(store_id, self._settings.WORKSPACE_DIR)
        store_workspace = repo_dir.parent
        store_workspace.mkdir(parents=True, exist_ok=True)
        s3_key = get_store_s3_key(store_id)

        logger.info(f"Downloading {s3_key} from S3 for store {store_id}")
        zip_buffer = io.BytesIO()
        try:
            self._s3_client.download_fileobj(
                Bucket=self._settings.S3_BUCKET_NAME,
                Key=s3_key,
                Fileobj=zip_buffer,
            )
        except (BotoCoreError, ClientError) as error:
            raise AgentManagerError(
                f"Failed to download repository zip for store {store_id} "
                f"from S3 key '{s3_key}': {error}"
            ) from error

        zip_buffer.seek(0)
        # Files left by a previous run may not be deletable by the host user yet.
        await self._command_executor.create_store_user(store_id)
        if repo_dir.exists():
            shutil.rmtree(repo_dir)
        repo_dir.mkdir(parents=True, exist_ok=True)

        with zipfile.ZipFile(zip_buffer) as zf:
            zf.extractall(repo_dir)

        self._download_env(store_id, repo_dir)
        # The host extracted the files, so hand them to the store user the tools run as.
        await self._command_executor.create_store_user(store_id)
        logger.info(f"Repository extracted to {repo_dir} for store {store_id}")

    def _download_env(self, store_id: str, repo_dir: Path) -> None:
        env_key = get_store_env_s3_key(
            store_id, environment=StoreEnvironment.DEVELOPMENT
        )
        env_buffer = io.BytesIO()
        try:
            self._s3_client.download_fileobj(
                Bucket=self._settings.S3_BUCKET_NAME,
                Key=env_key,
                Fileobj=env_buffer,
            )
        except ClientError as error:
            error_code = error.response.get("Error", {}).get("Code")
            if error_code in ("404", "NoSuchKey"):
                logger.warning(
                    f"Environment file not found at S3 key '{env_key}' for store {store_id}"
                )
                return
            raise AgentManagerError(
                f"Failed to download .env for store {store_id} "
                f"from S3 key '{env_key}': {error}"
            ) from error
        except BotoCoreError as error:
            raise AgentManagerError(
                f"Failed to download .env for store {store_id} "
                f"from S3 key '{env_key}': {error}"
            ) from error

        (repo_dir / ".env").write_bytes(env_buffer.getvalue())

    async def _save_workspace(self, store_id: str) -> None:
        repo_dir = resolve_repo_dir(store_id, self._settings.WORKSPACE_DIR)
        store_workspace = repo_dir.parent
        remove_external_symlinks(repo_dir)

        try:
            move_env_to_s3(
                self._s3_client,
                self._settings.S3_BUCKET_NAME,
                store_id,
                repo_dir,
                environment=StoreEnvironment.DEVELOPMENT,
            )
        except (BotoCoreError, ClientError) as error:
            raise AgentManagerError(
                f"Failed to upload updated .env for store {store_id}: {error}"
            ) from error

        # Keeps installed packages and build output out of the archive.
        clean_result = await self._command_executor.execute(
            ["git", "clean", "-fdX"], cwd=repo_dir, store_id=store_id
        )
        if clean_result.exit_code != 0:
            raise AgentManagerError(
                f"git clean failed for store {store_id}: {clean_result.stderr}"
            )

        zip_path = store_workspace / "repository.zip"
        if zip_path.exists():
            zip_path.unlink()

        await self._zip_tool(source_dir=repo_dir, output_zip=zip_path)

        s3_key = get_store_s3_key(store_id)
        try:
            self._s3_client.upload_file(
                Filename=str(zip_path),
                Bucket=self._settings.S3_BUCKET_NAME,
                Key=s3_key,
            )
        except (BotoCoreError, ClientError) as error:
            raise AgentManagerError(
                f"Failed to upload repository zip for store {store_id} "
                f"to S3 key '{s3_key}': {error}"
            ) from error

        logger.info(f"Repository uploaded to {s3_key} for store {store_id}")
