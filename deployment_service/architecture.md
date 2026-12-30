# Architecture Documentation

This document outlines the system architecture, infrastructure integrations, and design patterns for the `deployment_service` microservice.

---

## 1. System Overview

`deployment_service` is the microservice within the **easeinv** ecosystem responsible for the development and production deployments of the web stores created by `web_builder`.

The service currently consists of the FastAPI application, its settings, and the RabbitMQ and S3 clients. It exposes no custom endpoints, consumes no queues, and runs no deployments yet.

---

## 2. Application Layer

- **Entrypoint (`main.py`):** Configures logging and starts Uvicorn on `SERVER_HOST`:`SERVER_PORT` (default `127.0.0.1:5001`, next to `web_builder` on `5000`).
- **Application (`src/app.py`):** Defines the FastAPI `app`. It opens no infrastructure connections at startup.
- **Settings (`src/settings.py`):** `Settings` (`pydantic-settings`) loads environment variables and `.env`. `.env.example` lists every variable.
- **Logging (`src/utils/logger.py`):** `configure_logging()` sets up Rich logging at `LOG_LEVEL`; modules obtain loggers with `get_logger(__name__)`.

---

## 3. Infrastructure Integrations

This service owns no infrastructure containers. It connects to those of its sibling services.

### S3 Object Storage (`web_builder` SeaweedFS)
- **Service:** The `easeinv_seaweedfs` container defined in `web_builder/docker-compose.yml`, with its S3 API on host port `8334`. This is not the `server/` SeaweedFS, which uses port `8333`.
- **SDK:** `boto3` (synchronous; calls made from async code must be moved off the event loop, e.g. with `asyncio.to_thread`).
- **Configuration Layer:** `src/config/s3.py` provides `S3Config` (implementing the `S3ClientProvider` protocol) and the factory functions `get_s3_config` and `get_s3_client`. Clients use path-style addressing and `s3v4` signatures.
- **Settings:** `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION_NAME`, `S3_BUCKET_NAME`. Credentials must match `web_builder/seaweedfs/s3.json`, and the bucket must match the one configured in `web_builder`.
- **Storage Layout:** Written by `web_builder`, which owns the key format (`web_builder/src/utils/store.py`):
  - `web_stores/store-<store_id>/draft/repository.zip`: store source code without `.env`
  - `web_stores/store-<store_id>/environments/development/.env`
  - `web_stores/store-<store_id>/environments/production/.env`

### Message Broker (RabbitMQ)
- **Service:** The `easeinv-rabbitmq` container defined in `server/docker-compose.yml`, shared with `server` and `web_builder`, on host port `5672`.
- **SDK:** `aio-pika`
- **Configuration Layer:** `src/config/rabbitmq.py` provides `RabbitMQConfig` (implementing the `RabbitMQConnectionProvider` protocol) and the factory function `get_rabbitmq_config`. `connect()` opens a robust connection, which reconnects automatically once established, and `get_channel(connection)` opens a channel on it. The caller owns both and must close them.
- **Settings:** `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, and `RABBITMQ_PASSWORD`, from which `RABBITMQ_CONNECTION_URI` is computed with escaped credentials.
- **Queues:** None are declared yet.

---

## 4. Design Patterns

- **Client providers:** Each external client lives in its own `src/config/` module with a `Protocol`, a config class built through `from_settings()`, and factory functions. Consumers receive clients through constructor injection.
- **Centralized settings:** Environment variables are read only in `src/settings.py`.

---

## 5. Project Directory Structure

```text
deployment_service/
├── main.py                     # Server entrypoint
├── Makefile                    # Install, serve, test, and lint commands
├── pyproject.toml              # Dependencies and ruff configuration
├── .env.example                # Environment variable template
├── AGENTS.md                   # Engineering rules (CLAUDE.md and GEMINI.md link here)
├── architecture.md
├── src/
│   ├── app.py                  # FastAPI application
│   ├── settings.py             # Environment settings
│   ├── config/
│   │   ├── rabbitmq.py         # RabbitMQ client
│   │   └── s3.py               # S3 client
│   └── utils/
│       └── logger.py           # Logging setup
└── tests/
    ├── test_rabbitmq_config.py
    └── test_s3_config.py
```

---

## 6. Architecture Maintenance Policy

Update this document with every architectural change, structural modification, or new integration. Describe only what exists, and do not add dates or changelogs.
