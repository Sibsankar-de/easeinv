import aio_pika
from aio_pika.abc import AbstractChannel, HeadersType

from src.schemas.event import DeploymentEvent


class QueuePublisher:
    def __init__(self, channel: AbstractChannel, event_queue_name: str) -> None:
        self._channel: AbstractChannel = channel
        self._event_queue_name: str = event_queue_name

    async def publish_event(self, event: DeploymentEvent) -> None:
        await self.publish(self._event_queue_name, event.model_dump_json().encode())

    async def publish(
        self, queue_name: str, body: bytes, headers: HeadersType | None = None
    ) -> None:
        message = aio_pika.Message(
            body=body,
            delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            content_type="application/json",
            headers=headers,
        )
        await self._channel.default_exchange.publish(message, routing_key=queue_name)
