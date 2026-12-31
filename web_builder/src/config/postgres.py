from typing import Protocol, runtime_checkable

from sqlalchemy import URL
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from src.settings import Settings, settings


@runtime_checkable
class PostgresEngineProvider(Protocol):
    def create_engine(self) -> AsyncEngine: ...


class PostgresConfig:
    def __init__(
        self, host: str, port: int, user: str, password: str, database: str
    ) -> None:
        self.url: URL = URL.create(
            drivername="postgresql+asyncpg",
            username=user,
            password=password,
            host=host,
            port=port,
            database=database,
        )

    @classmethod
    def from_settings(cls, app_settings: Settings = settings) -> "PostgresConfig":
        return cls(
            host=app_settings.POSTGRES_HOST,
            port=app_settings.POSTGRES_PORT,
            user=app_settings.POSTGRES_USER,
            password=app_settings.POSTGRES_PASSWORD,
            database=app_settings.POSTGRES_DB,
        )

    def create_engine(self) -> AsyncEngine:
        return create_async_engine(self.url, pool_pre_ping=True)


def get_postgres_config() -> PostgresConfig:
    return PostgresConfig.from_settings()


def get_postgres_engine() -> AsyncEngine:
    return get_postgres_config().create_engine()
