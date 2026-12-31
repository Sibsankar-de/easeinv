import asyncio

from alembic import context
from sqlalchemy import Connection

from src.config.postgres import get_postgres_engine
from src.db.models import Base


def run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


async def run_with_new_connection() -> None:
    engine = get_postgres_engine()
    async with engine.begin() as connection:
        await connection.run_sync(run_migrations)
    await engine.dispose()


# The service passes its own connection at startup; the alembic command has none.
startup_connection: Connection | None = context.config.attributes.get("connection")
if startup_connection is not None:
    run_migrations(startup_connection)
else:
    asyncio.run(run_with_new_connection())
