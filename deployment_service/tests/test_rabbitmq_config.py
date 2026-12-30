import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from src.config.rabbitmq import RabbitMQConfig, RabbitMQConnectionProvider
from src.settings import Settings


def build_config() -> RabbitMQConfig:
    return RabbitMQConfig(
        connection_uri="amqp://localhost",
        job_queue_name="jobs",
        event_queue_name="events",
        retry_delay_ms=4000,
    )


class TestRabbitMQConfig(unittest.IsolatedAsyncioTestCase):
    def test_from_settings_escapes_credentials(self) -> None:
        config = RabbitMQConfig.from_settings(
            Settings(
                RABBITMQ_HOST="rabbitmq.internal",
                RABBITMQ_PORT=5673,
                RABBITMQ_USER="easeinv_user",
                RABBITMQ_PASSWORD="p@ss:word%",
            )
        )

        self.assertIsInstance(config, RabbitMQConnectionProvider)
        self.assertEqual(
            config.connection_uri,
            "amqp://easeinv_user:p%40ss%3Aword%25@rabbitmq.internal:5673",
        )

    async def test_connect_uses_connection_uri(self) -> None:
        config = build_config()

        with patch(
            "src.config.rabbitmq.aio_pika.connect_robust", new_callable=AsyncMock
        ) as connect_robust:
            connection = await config.connect()

        connect_robust.assert_awaited_once_with("amqp://localhost")
        self.assertIs(connection, connect_robust.return_value)

    async def test_get_channel_opens_channel_on_connection(self) -> None:
        connection = MagicMock()
        connection.channel = AsyncMock()

        channel = await build_config().get_channel(connection)

        connection.channel.assert_awaited_once_with()
        self.assertIs(channel, connection.channel.return_value)

    async def test_declare_job_queues_routes_failures_through_retry(self) -> None:
        channel = MagicMock()
        channel.declare_queue = AsyncMock()

        await build_config().declare_job_queues(channel)

        dlq, retry, main = channel.declare_queue.await_args_list
        self.assertEqual(dlq.args, ("jobs_dlq",))
        self.assertEqual(retry.args, ("jobs_retry",))
        self.assertEqual(
            retry.kwargs["arguments"],
            {
                "x-dead-letter-exchange": "",
                "x-dead-letter-routing-key": "jobs",
                "x-message-ttl": 4000,
            },
        )
        self.assertEqual(main.args, ("jobs",))
        self.assertEqual(
            main.kwargs["arguments"]["x-dead-letter-routing-key"], "jobs_retry"
        )


if __name__ == "__main__":
    unittest.main()
