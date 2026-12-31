import asyncio
from collections.abc import Awaitable, Callable
import io
from pathlib import Path
from typing import Any

from botocore.exceptions import ClientError

from src.agent_manager.schemas import Task
from src.schemas.job import (
    Job,
    JobRecord,
    JobStatus,
    QuestionnaireRecord,
    StageRecord,
)
from src.services.command_execution import (
    CommandExecutionManager,
    CommandExecutionResult,
)
from src.db.repository import JobRepository


def build_task(node_id: str = "build_page") -> Task:
    return Task(node_id=node_id, name="Build page", work_context="Build the page")


class InMemoryJobRepository(JobRepository):
    def __init__(self) -> None:
        self.records: dict[str, JobRecord] = {}
        self.questionnaires: dict[str, QuestionnaireRecord] = {}

    async def open_job(self, job: Job) -> JobRecord:
        record = self.records.setdefault(
            job.job_id, JobRecord(job_id=job.job_id, status=JobStatus.RUNNING)
        )
        return record.model_copy(deep=True)

    async def start_from_commit(self, job_id: str, base_commit: str) -> None:
        self.records[job_id] = JobRecord(
            job_id=job_id, status=JobStatus.RUNNING, base_commit=base_commit
        )

    async def save_stage(self, job_id: str, record: StageRecord) -> None:
        self.records[job_id].stages[record.stage] = record
        self.records[job_id].status = (
            JobStatus.RUNNING if record.status == JobStatus.COMPLETED else record.status
        )

    async def complete_job(self, job_id: str) -> None:
        self.records[job_id].status = JobStatus.COMPLETED

    async def open_questionnaire(
        self, record: QuestionnaireRecord
    ) -> QuestionnaireRecord:
        return self.questionnaires.setdefault(record.job_id, record)

    async def record_answers(self, job_id: str, answers: list[dict[str, Any]]) -> bool:
        questionnaire = self.questionnaires.get(job_id)
        if questionnaire is None or questionnaire.answers is not None:
            return False
        questionnaire.answers = answers
        return True

    async def release_waiting_jobs(
        self, publish: Callable[[Job], Awaitable[None]]
    ) -> int:
        released = 0
        for job_id, item in self.questionnaires.items():
            record = self.records[job_id]
            is_ready = item.answers is not None or item.seconds_left <= 0
            if record.status == JobStatus.WAITING and is_ready:
                await publish(item.job)
                record.status = JobStatus.RUNNING
                released += 1
        return released


class InMemoryS3:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def download_fileobj(self, Bucket: str, Key: str, Fileobj: io.BytesIO) -> None:
        if Key not in self.objects:
            raise ClientError({"Error": {"Code": "404", "Message": "Not found"}}, "GetObject")
        Fileobj.write(self.objects[Key])

    def put_object(self, Bucket: str, Key: str, Body: bytes) -> None:
        self.objects[Key] = Body

    def upload_file(self, Filename: str, Bucket: str, Key: str) -> None:
        self.objects[Key] = Path(Filename).read_bytes()

    def delete_object(self, Bucket: str, Key: str) -> None:
        self.objects.pop(Key, None)


class LocalCommandExecutor(CommandExecutionManager):
    """Runs the commands on the host, inside a temporary workspace."""

    def __init__(self, workspace_dir: Path) -> None:
        self._workspace_dir = workspace_dir

    async def create_store_user(self, store_id: str) -> None: ...

    async def remove_store_workspace(self, store_id: str) -> None: ...

    async def execute(
        self,
        command: str | list[str],
        cwd: Path | str | None = None,
        store_id: str | None = None,
    ) -> CommandExecutionResult:
        directory = Path(cwd or ".")
        if not directory.is_absolute():
            directory = self._workspace_dir / str(store_id) / directory
        args = ["bash", "-c", command] if isinstance(command, str) else command
        process = await asyncio.create_subprocess_exec(
            *args,
            cwd=directory,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await process.communicate()
        return CommandExecutionResult(
            exit_code=process.returncode or 0,
            stdout=stdout.decode(),
            stderr=stderr.decode(),
        )
