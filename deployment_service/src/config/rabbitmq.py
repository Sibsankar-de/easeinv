from typing import Protocol, runtime_checkable

import aio_pika
from aio_pika.abc import AbstractRobustChannel, AbstractRobustConnection

from src.settings import Settings, settings


@runtime_checkable
class RabbitMQConnectionProvider(Protocol):
    async def connect(self) -> AbstractRobustConnection: ...
    async def get_channel(
        self, connection: AbstractRobustConnection
    ) -> AbstractRobustChannel: ...


class RabbitMQConfig:
    def __init__(self, connection_uri: str) -> None:
        self.connection_uri: str = connection_uri

    @classmethod
    def from_settings(cls, app_settings: Settings = settings) -> "RabbitMQConfig":
        return cls(connection_uri=app_settings.RABBITMQ_CONNECTION_URI)

    async def connect(self) -> AbstractRobustConnection:
        return await aio_pika.connect_robust(self.connection_uri)

    async def get_channel(
        self, connection: AbstractRobustConnection
    ) -> AbstractRobustChannel:
        return await connection.channel()


def get_rabbitmq_config() -> RabbitMQConfig:
    return RabbitMQConfig.from_settings()
