import asyncio

from src.agent_manager.schemas import QuestionAnswerEvent
from src.utils.logger import get_logger

logger = get_logger(__name__)


class UserInteractionManager:
    def __init__(self) -> None:
        self._pending: dict[str, asyncio.Future[QuestionAnswerEvent]] = {}

    def register_waiter(self, job_id: str) -> asyncio.Future[QuestionAnswerEvent]:
        existing = self._pending.pop(job_id, None)
        if existing is not None and not existing.done():
            existing.cancel()

        loop = asyncio.get_running_loop()
        future: asyncio.Future[QuestionAnswerEvent] = loop.create_future()
        self._pending[job_id] = future
        return future

    async def wait_for_answer(
        self, job_id: str, timeout_seconds: float
    ) -> QuestionAnswerEvent | None:
        future = self._pending.get(job_id)
        if future is None:
            future = self.register_waiter(job_id)

        try:
            return await asyncio.wait_for(future, timeout=timeout_seconds)
        except TimeoutError:
            logger.info(
                f"Question wait timed out after {timeout_seconds}s for job {job_id}"
            )
            return None
        finally:
            if self._pending.get(job_id) is future:
                self._pending.pop(job_id, None)

    def resolve_answer(self, event: QuestionAnswerEvent) -> bool:
        future = self._pending.get(event.job_id)
        if future is None or future.done():
            logger.warning(f"No pending question waiter found for job {event.job_id}")
            return False

        future.set_result(event)
        logger.info(f"Resolved user answers for job {event.job_id}")
        return True

    def cancel_waiter(self, job_id: str) -> None:
        future = self._pending.pop(job_id, None)
        if future is not None and not future.done():
            future.cancel()
