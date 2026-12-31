from abc import ABC, abstractmethod
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

from sqlalchemy import delete, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from src.config.postgres import get_postgres_engine
from src.db.migrations.runner import upgrade_to_latest
from src.db.models import AgentSessionModel, JobModel, QuestionnaireModel
from src.schemas.job import (
    Job,
    JobRecord,
    JobStatus,
    QuestionnaireRecord,
    StageRecord,
)


class JobRepository(ABC):
    @abstractmethod
    async def open_job(self, job: Job) -> JobRecord:
        """Returns the saved progress of the job, creating the record on the first attempt."""

    @abstractmethod
    async def start_from_commit(self, job_id: str, base_commit: str) -> None:
        """Drops all saved stages and records the commit that new ones will build on."""

    @abstractmethod
    async def save_stage(self, job_id: str, record: StageRecord) -> None: ...

    @abstractmethod
    async def complete_job(self, job_id: str) -> None:
        """Marks the job completed and drops the conversations, which only a retry needs."""

    @abstractmethod
    async def open_questionnaire(
        self, record: QuestionnaireRecord
    ) -> QuestionnaireRecord:
        """Saves the questions, or returns the ones that the job has already asked."""

    @abstractmethod
    async def record_answers(self, job_id: str, answers: list[dict[str, Any]]) -> bool:
        """Saves the answers; false when the job has none to receive."""

    @abstractmethod
    async def release_waiting_jobs(
        self, publish: Callable[[Job], Awaitable[None]]
    ) -> int:
        """
        Publishes every waiting job whose questions are answered or expired, and returns
        how many. A job stops waiting in the same step, so it is published only once.
        """


class PostgresJobRepository(JobRepository):
    def __init__(self, engine: AsyncEngine) -> None:
        self._engine = engine
        self._session = async_sessionmaker(engine, expire_on_commit=False)

    async def initialize(self) -> None:
        async with self._engine.begin() as connection:
            await connection.run_sync(upgrade_to_latest)

    async def close(self) -> None:
        await self._engine.dispose()

    async def open_job(self, job: Job) -> JobRecord:
        async with self._session.begin() as session:
            await session.execute(
                insert(JobModel)
                .values(
                    job_id=job.job_id,
                    store_id=job.store_id,
                    type=job.type.value,
                    status=JobStatus.RUNNING.value,
                    stage=0,
                )
                .on_conflict_do_nothing()
            )
            row = await session.get_one(JobModel, job.job_id)
            stages = await session.scalars(
                select(AgentSessionModel).where(AgentSessionModel.job_id == job.job_id)
            )
            return JobRecord(
                job_id=row.job_id,
                status=JobStatus(row.status),
                base_commit=row.base_commit,
                stages={
                    item.stage: StageRecord.model_validate(item, from_attributes=True)
                    for item in stages
                },
            )

    async def start_from_commit(self, job_id: str, base_commit: str) -> None:
        async with self._session.begin() as session:
            await session.execute(
                delete(AgentSessionModel).where(AgentSessionModel.job_id == job_id)
            )
            await session.execute(
                update(JobModel)
                .where(JobModel.job_id == job_id)
                .values(
                    base_commit=base_commit, stage=0, status=JobStatus.RUNNING.value
                )
            )

    async def save_stage(self, job_id: str, record: StageRecord) -> None:
        status = (
            JobStatus.RUNNING
            if record.status == JobStatus.COMPLETED
            else record.status
        )
        async with self._session.begin() as session:
            await session.merge(AgentSessionModel(job_id=job_id, **record.model_dump()))
            await session.execute(
                update(JobModel)
                .where(JobModel.job_id == job_id)
                .values(stage=record.stage, status=status.value)
            )

    async def complete_job(self, job_id: str) -> None:
        async with self._session.begin() as session:
            await session.execute(
                update(JobModel)
                .where(JobModel.job_id == job_id)
                .values(status=JobStatus.COMPLETED.value)
            )
            await session.execute(
                update(AgentSessionModel)
                .where(AgentSessionModel.job_id == job_id)
                .values(messages=[])
            )

    async def open_questionnaire(
        self, record: QuestionnaireRecord
    ) -> QuestionnaireRecord:
        values = record.model_dump(exclude={"job"})
        async with self._session.begin() as session:
            await session.execute(
                insert(QuestionnaireModel)
                .values(**values, job=record.job.model_dump(mode="json"))
                .on_conflict_do_nothing()
            )
            row = await session.get_one(QuestionnaireModel, record.job_id)
            return QuestionnaireRecord.model_validate(row, from_attributes=True)

    async def record_answers(self, job_id: str, answers: list[dict[str, Any]]) -> bool:
        async with self._session.begin() as session:
            saved = await session.scalar(
                update(QuestionnaireModel)
                .where(
                    QuestionnaireModel.job_id == job_id,
                    QuestionnaireModel.answers.is_(None),
                )
                .values(answers=answers)
                .returning(QuestionnaireModel.job_id)
            )
            return saved is not None

    async def release_waiting_jobs(
        self, publish: Callable[[Job], Awaitable[None]]
    ) -> int:
        released = 0
        while await self._release_next_job(publish):
            released += 1
        return released

    async def _release_next_job(
        self, publish: Callable[[Job], Awaitable[None]]
    ) -> bool:
        async with self._session.begin() as session:
            questionnaire = await session.scalar(
                select(QuestionnaireModel)
                .join(JobModel, JobModel.job_id == QuestionnaireModel.job_id)
                .where(
                    JobModel.status == JobStatus.WAITING.value,
                    or_(
                        QuestionnaireModel.answers.is_not(None),
                        QuestionnaireModel.expires_at <= datetime.now(timezone.utc),
                    ),
                )
                .limit(1)
                .with_for_update(of=JobModel, skip_locked=True)
            )
            if questionnaire is None:
                return False
            await session.execute(
                update(JobModel)
                .where(JobModel.job_id == questionnaire.job_id)
                .values(status=JobStatus.RUNNING.value)
            )
            # Inside the transaction, so that the job keeps waiting when this fails.
            await publish(Job.model_validate(questionnaire.job))
            return True


@lru_cache
def get_job_repository() -> PostgresJobRepository:
    return PostgresJobRepository(get_postgres_engine())
