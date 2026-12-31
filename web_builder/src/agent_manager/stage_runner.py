import asyncio
from collections.abc import Awaitable, Callable, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any

from langchain_core.messages import messages_from_dict, messages_to_dict
from pydantic import TypeAdapter

from src.llm.agent_session import AgentSession, agent_session_context
from src.schemas.job import Job, JobPausedError, JobRecord, JobStatus, StageRecord
from src.db.repository import JobRepository
from src.utils.logger import get_logger

logger = get_logger(__name__)

PLANNER_STAGE = 1
FIRST_WORKER_STAGE = 2


class StageRunner:
    """
    Runs the numbered stages of one job. A failed stage is retried in place and continues its
    agent session. When a later attempt of the job runs, completed stages return their saved
    output and the failed one continues where it stopped.
    """

    def __init__(
        self,
        job: Job,
        record: JobRecord,
        job_repository: JobRepository,
        save_workspace: Callable[[], Awaitable[None]],
        max_retries: int,
        retry_delay_seconds: float,
    ) -> None:
        self._job = job
        self._record = record
        self._job_repository = job_repository
        self._save_workspace = save_workspace
        self._max_retries = max_retries
        self._retry_delay_seconds = retry_delay_seconds

    def is_completed(self, stage: int) -> bool:
        saved = self._record.stages.get(stage)
        return saved is not None and saved.status == JobStatus.COMPLETED

    async def run[T](
        self,
        stage: int,
        name: str,
        output_type: Any,
        action: Callable[[], Awaitable[T]],
    ) -> T:
        adapter: TypeAdapter[T] = TypeAdapter(output_type)
        saved = self._record.stages.get(stage)
        if saved is not None and saved.status == JobStatus.COMPLETED:
            logger.info(f"Job {self._job.job_id}: stage {stage} ({name}) already completed")
            return adapter.validate_python(saved.output)

        self._job.stage = stage
        session = self._open_session(stage, saved)
        logger.info(
            f"Job {self._job.job_id}: running stage {stage} ({name}) "
            f"with {len(session.messages)} saved message(s)"
        )
        try:
            with agent_session_context(session):
                output = await self._run_with_retries(stage, name, action)
        except JobPausedError:
            await self._save(stage, name, JobStatus.WAITING, session)
            raise
        except (Exception, asyncio.CancelledError) as error:
            await self._save_failure(stage, name, session, error)
            raise

        await self._save(
            stage,
            name,
            JobStatus.COMPLETED,
            session,
            output=adapter.dump_python(output, mode="json"),
        )
        return output

    async def _run_with_retries[T](
        self, stage: int, name: str, action: Callable[[], Awaitable[T]]
    ) -> T:
        for attempt in range(1, self._max_retries + 1):
            try:
                return await action()
            except JobPausedError:
                raise
            except Exception as error:
                logger.warning(
                    f"Job {self._job.job_id}: stage {stage} ({name}) failed, "
                    f"retry {attempt}/{self._max_retries}: {error}"
                )
                await asyncio.sleep(self._retry_delay_seconds * attempt)
        return await action()

    def _open_session(self, stage: int, saved: StageRecord | None) -> AgentSession:
        session = AgentSession(session_id=f"{self._job.job_id}:{stage}")
        if saved is not None:
            session.messages.extend(messages_from_dict(saved.messages))
            session.input_tokens = saved.input_tokens
            session.cached_tokens = saved.cached_tokens
            session.output_tokens = saved.output_tokens
        return session

    async def _save_failure(
        self, stage: int, name: str, session: AgentSession, error: BaseException
    ) -> None:
        try:
            await self._save(
                stage,
                name,
                JobStatus.FAILED,
                session,
                error=str(error) or type(error).__name__,
            )
        except Exception as save_error:
            logger.warning(
                f"Job {self._job.job_id}: progress of stage {stage} ({name}) "
                f"could not be saved: {save_error}"
            )

    async def _save(
        self,
        stage: int,
        name: str,
        status: JobStatus,
        session: AgentSession,
        output: Any = None,
        error: str | None = None,
    ) -> None:
        # The files go first: a saved conversation must never describe edits that are lost.
        await self._save_workspace()
        await self._job_repository.save_stage(
            self._job.job_id,
            StageRecord(
                stage=stage,
                name=name,
                status=status,
                messages=messages_to_dict(session.messages),
                output=output,
                error=error,
                input_tokens=session.input_tokens,
                cached_tokens=session.cached_tokens,
                output_tokens=session.output_tokens,
            ),
        )


_CURRENT_STAGE_RUNNER: ContextVar[StageRunner | None] = ContextVar(
    "current_stage_runner", default=None
)


def get_current_stage_runner() -> StageRunner | None:
    return _CURRENT_STAGE_RUNNER.get()


@contextmanager
def stage_runner_context(runner: StageRunner) -> Iterator[StageRunner]:
    token = _CURRENT_STAGE_RUNNER.set(runner)
    try:
        yield runner
    finally:
        _CURRENT_STAGE_RUNNER.reset(token)
