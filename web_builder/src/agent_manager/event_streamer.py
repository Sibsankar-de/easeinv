from typing import Protocol, runtime_checkable

import aio_pika
from aio_pika.abc import AbstractRobustChannel

from src.agent_manager.schemas import (
    ActionEvent,
    ActionLog,
    EndEvent,
    ErrorEvent,
    MessageEvent,
    QuestionItem,
    QuestionnaireEvent,
    TaskEvent,
    TaskEventItem,
    TaskStatus,
    UsageEvent,
)
from src.settings import settings
from src.utils.logger import get_logger

logger = get_logger(__name__)

StreamEvent = (
    TaskEvent
    | ActionEvent
    | MessageEvent
    | QuestionnaireEvent
    | UsageEvent
    | EndEvent
    | ErrorEvent
)


@runtime_checkable
class EventStreamPublisher(Protocol):
    async def publish(self, queue_name: str, payload: str) -> None: ...


class RabbitMQEventPublisher:
    def __init__(self, channel: AbstractRobustChannel) -> None:
        self._channel: AbstractRobustChannel = channel

    async def publish(self, queue_name: str, payload: str) -> None:
        if self._channel.is_closed:
            raise RuntimeError("RabbitMQ channel is closed for event streaming")

        message = aio_pika.Message(
            body=payload.encode("utf-8"),
            delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            content_type="application/json",
        )
        await self._channel.default_exchange.publish(message, routing_key=queue_name)


class EventStreamer:
    def __init__(
        self,
        publisher: EventStreamPublisher | None = None,
        queue_name: str = settings.EVENT_STREAM_QUEUE,
    ) -> None:
        self._publisher: EventStreamPublisher | None = publisher
        self._queue_name: str = queue_name

    @property
    def queue_name(self) -> str:
        return self._queue_name

    async def emit(self, event: StreamEvent) -> None:
        if self._publisher is None:
            return

        payload = event.model_dump_json()
        try:
            await self._publisher.publish(self._queue_name, payload)
        except Exception as error:
            logger.warning(
                f"Failed to stream {event.event_type} event to '{self._queue_name}': {error}"
            )

    async def emit_task_event(
        self,
        job_id: str,
        task_list: list[TaskEventItem],
        task_id: str | None = None,
        agent_id: str | None = None,
    ) -> TaskEvent:
        event = TaskEvent(
            job_id=job_id,
            task_id=task_id,
            agent_id=agent_id,
            task_list=task_list,
        )
        await self.emit(event)
        return event

    async def emit_action_event(
        self,
        job_id: str,
        action_log: ActionLog,
        agent_id: str = "",
        stage: str = "",
    ) -> ActionEvent:
        event = ActionEvent(
            job_id=job_id,
            agent_id=agent_id,
            stage=stage,
            action_log=action_log,
        )
        await self.emit(event)
        return event

    async def emit_message_event(
        self,
        job_id: str,
        message: str,
        stage: str = "",
        agent_id: str | None = None,
    ) -> MessageEvent:
        event = MessageEvent(
            job_id=job_id,
            stage=stage,
            agent_id=agent_id,
            message=message,
        )
        await self.emit(event)
        return event

    async def emit_questionnaire_event(
        self,
        job_id: str,
        questions: list[QuestionItem],
        timeout_seconds: float,
        stage: str = "planner",
        agent_id: str | None = None,
        questionnaire_id: str | None = None,
    ) -> QuestionnaireEvent:
        event = QuestionnaireEvent(
            job_id=job_id,
            questions=questions,
            timeout_seconds=timeout_seconds,
            stage=stage,
            agent_id=agent_id,
            **(
                {"questionnaire_id": questionnaire_id}
                if questionnaire_id is not None
                else {}
            ),
        )
        await self.emit(event)
        return event

    async def emit_usage_event(
        self,
        job_id: str,
        input_tokens: int,
        output_tokens: int,
        total_tokens: int,
    ) -> UsageEvent:
        event = UsageEvent(
            job_id=job_id,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            total_tokens=total_tokens,
        )
        await self.emit(event)
        return event

    async def emit_end_event(
        self,
        job_id: str,
        store_id: str = "",
        run_id: str = "",
        status: TaskStatus = TaskStatus.COMPLETED,
        message: str = "",
    ) -> EndEvent:
        event = EndEvent(
            job_id=job_id,
            store_id=store_id,
            run_id=run_id,
            status=status,
            message=message,
        )
        await self.emit(event)
        return event

    async def emit_error_event(
        self,
        job_id: str,
        error: str,
        run_id: str = "",
        task_id: str | None = None,
        agent_id: str | None = None,
        action_id: str | None = None,
        stage: str = "",
    ) -> ErrorEvent:
        event = ErrorEvent(
            job_id=job_id,
            run_id=run_id,
            task_id=task_id,
            agent_id=agent_id,
            action_id=action_id,
            stage=stage,
            error=error,
        )
        await self.emit(event)
        return event
