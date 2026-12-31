# Architecture Documentation

This document outlines the system architecture, infrastructure integrations, and design patterns for the `deployment_service` microservice.

---

## 1. System Overview

`deployment_service` is the microservice within the **easeinv** ecosystem responsible for the development and production deployments of the web stores created by `web_builder`.

The service consumes deployment jobs that `server` publishes to RabbitMQ and reports the results back on an event queue. Its jobs start and stop development previews of web stores through the Preview Manager. It exposes no custom endpoints.

---

## 2. Application Layer

- **Entrypoint (`main.py`):** Configures logging and starts Uvicorn on `SERVER_HOST`:`SERVER_PORT` (default `127.0.0.1:5001`, next to `web_builder` on `5000`).
- **Application (`src/app.py`):** Defines the FastAPI `app`, whose lifespan starts and stops the `JobManager`. Startup fails when RabbitMQ or the preview container is not available.
- **Settings (`src/settings.py`):** `Settings` (`pydantic-settings`) loads environment variables and `.env`. `.env.example` lists every variable.
- **Logging (`src/utils/logger.py`):** `configure_logging()` sets up Rich logging at `LOG_LEVEL`; modules obtain loggers with `get_logger(__name__)`.

---

## 3. Infrastructure Integrations

S3 and RabbitMQ run in the containers of the sibling services. The only container this service owns is the preview container (`docker-compose.yml`), described in the Preview Manager section.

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
- **Configuration Layer:** `src/config/rabbitmq.py` provides `RabbitMQConfig` (implementing the `RabbitMQConnectionProvider` protocol) and the factory function `get_rabbitmq_config`. `declare_job_queues(channel)` and `declare_event_queue(channel)` declare the queues. `connect()` opens a robust connection, which reconnects automatically once established, and `get_channel(connection)` opens a channel on it. The caller owns both and must close them.
- **Settings:** `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, and `RABBITMQ_PASSWORD`, from which `RABBITMQ_CONNECTION_URI` is computed with escaped credentials.
- **Queues:** `DEPLOYMENT_JOB_QUEUE` (inbound, with its `_retry` and `_dlq` queues) and `DEPLOYMENT_EVENT_QUEUE` (outbound). Names, arguments, and `RABBITMQ_RETRY_DELAY_MS` must match `server`.

---

## 4. Job Processing

### Jobs (`src/schemas/job.py`)
`Job` carries `job_id`, `store_id`, `type`, `retry_count`, `max_retries`, and `payload`. The type `WEB_STORE_PREVIEW` builds the latest draft of a store and runs it as a preview; `WEB_STORE_PREVIEW_STOP` stops that preview. The payload of both holds the `store_key`.

### Job Manager (`src/services/job_manager.py`)
- Consumes `DEPLOYMENT_JOB_QUEUE`, running up to 2 jobs at a time, and passes each to the worker of its type (`src/workers/`).
- A failed job goes to the retry queue until `max_retries` is reached, then to the DLQ, and the failure is reported. Invalid messages go straight to the DLQ.
- A retry is skipped when a newer job of the same store was received, because it would take down the newer preview or bring back a stopped one.
- Jobs are acknowledged after they finish, so a job interrupted by a shutdown is redelivered.

### Events (`src/schemas/event.py`)
Published to `DEPLOYMENT_EVENT_QUEUE` by `QueuePublisher` (`src/services/queue_publisher.py`):
- `preview_running_event`: `job_id` and `url`.
- `preview_failed_event`: `job_id` and `error`, sent after the last attempt.
- `preview_sync_event`: `running_store_keys`, sent at startup before consuming jobs, so `server` can mark all other previews as stopped.

---

## 5. Preview Manager

Runs the draft of a web store in the preview container and serves it at `<store_key>.<preview domain>` over HTTP. The design diagram is `preview_manager_architecture.png`.

### Preview Manager (`src/services/preview_manager.py`)
`PreviewManager.from_settings()` builds the manager. Calls for the same store key run one at a time under an in-process lock.
- `start_preview(store_id, store_key)` returns the preview URL:
  1. Loads `draft/repository.zip` and the development `.env` from S3 and adds the `.env` to the archive.
  2. Removes any preview of the same store, including one left by an earlier run of the service.
  3. Extracts the archive in the container and runs `npm ci`.
  4. Allocates a port and starts the dev server (`npm run dev`) on it, moving to the next port if it is taken.
  5. Publishes the nginx route. If any step fails, the preview is removed and its port released.
- `restore_previews()` finds the previews an earlier run of the service left running, reserves their ports, and returns their store keys. The nginx routes in the container are the record of what is running.
- `stop_preview(store_key)` removes the route, the processes, the files, and the port allocation.
- `store_key` is `WebStore.storeKey` from `server` (`store_<8 hex characters>`). It is validated because it becomes a system user, a path, and an nginx host.

Previews use the dev server because stores fetch uncached data that `next build` refuses to prerender, and because stores mark login cookies `secure` in production mode, which does not work over HTTP.

### Port Allocator (`src/services/port_allocator.py`)
Tracks the pool `PREVIEW_PORT_START`-`PREVIEW_PORT_END` in memory. A port is available, used by a store, or unusable because another process in the container holds it. The state belongs to one `PreviewManager` instance, so only one may manage a container.

### Preview Container (`src/services/preview_container.py`, `docker/`, `scripts/`)
- **Container:** `easeinv-preview` (Node 20, nginx), limited to 2 CPUs and 4 GB of memory shared by all previews.
- **Network:** The bridge network `preview-network` gives stores outbound access to external APIs, and `host.docker.internal` reaches services on the host. Only the nginx port is published.
- **Access:** `PreviewContainer` runs `scripts/*.sh`, which are copied into the image, through `docker exec`. The archive is sent over stdin, so nothing is mounted from the host.
- **Isolation:** Each store runs as its own system user, named after its key, in `/previews/<store_key>` (mode `700`). Dev servers listen on the container loopback; only the nginx port is exposed.
- **Dev logo:** `start_preview.sh` hides the Next.js logo through the dev server's own endpoint, which covers stores whose `next.config.ts` does not set `devIndicators: false`. Error messages stay visible.
- **Store API access:** `EASEINV_API_URL` in the container overrides the value in the store `.env`. Leave it unset when the store value is reachable from the container.

### Nginx (`nginx/main.conf`)
- `main.conf` maps the request host to the port of a store. Each store has one map entry in `/etc/nginx/previews/<store_key>.conf`. Unknown hosts get `404`.
- The routes are on a tmpfs, so a container restart drops them together with the dev servers.
- `Origin` is rewritten to localhost for the dev server's internal endpoints, which reject other origins.
- `nginx/preview-bridge.js` is added to every store page with `sub_filter`, so stores do not contain it. The dashboard cannot read a frame of another origin, so the script reports the current page to it with `postMessage` and runs its back, forward, reload and navigate commands. The message format must match `use-preview-frame.ts` in `client`.
- `scripts/reload_nginx.sh` waits until the old workers stop accepting requests, so a published route is live when the script returns.

### Settings
- `PREVIEW_CONTAINER_NAME`, `PREVIEW_PORT_START`, `PREVIEW_PORT_END`
- `PREVIEW_WILDCARD_URL`: `*` is replaced with the store key, e.g. `http://*.preview.easeinv.store`
- `PREVIEW_NGINX_PORT` (host port of nginx) and `EASEINV_API_URL`, read by `docker-compose.yml`

---

## 6. Design Patterns

- **Client providers:** Each external client lives in its own `src/config/` module with a `Protocol`, a config class built through `from_settings()`, and factory functions. Consumers receive clients through constructor injection.
- **Centralized settings:** Environment variables are read only in `src/settings.py`.

---

## 7. Project Directory Structure

```text
deployment_service/
├── main.py                     # Server entrypoint
├── Makefile                    # Install, container, serve, test, and lint commands
├── docker-compose.yml          # Preview container
├── pyproject.toml              # Dependencies and ruff configuration
├── .env.example                # Environment variable template
├── AGENTS.md                   # Engineering rules (CLAUDE.md and GEMINI.md link here)
├── architecture.md
├── docker/Dockerfile           # Preview container image
├── nginx/
│   ├── main.conf               # Host to preview port routing
│   └── preview-bridge.js       # Connects a framed store page to the dashboard
├── scripts/                    # Scripts run inside the preview container
├── src/
│   ├── app.py                  # FastAPI application
│   ├── settings.py             # Environment settings
│   ├── config/
│   │   ├── rabbitmq.py         # RabbitMQ client
│   │   └── s3.py               # S3 client
│   ├── schemas/                # Job and event messages
│   ├── services/
│   │   ├── job_manager.py      # Consumes deployment jobs
│   │   ├── port_allocator.py   # Preview port pool
│   │   ├── preview_container.py # Runs scripts in the preview container
│   │   ├── preview_manager.py  # Starts and stops store previews
│   │   └── queue_publisher.py  # Publishes events and retries
│   ├── workers/                # One worker per job type
│   └── utils/
│       ├── logger.py           # Logging setup
│       └── store.py            # S3 keys of a store
└── tests/
    ├── test_job_manager.py
    ├── test_port_allocator.py
    ├── test_preview_container.py
    ├── test_preview_manager.py
    ├── test_rabbitmq_config.py
    └── test_s3_config.py
```

---

## 8. Architecture Maintenance Policy

Update this document with every architectural change, structural modification, or new integration. Describe only what exists, and do not add dates or changelogs.
