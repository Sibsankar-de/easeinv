# deployment_service

Handles development and production deployments of easeinv web stores.

## Setup

Requires [`uv`](https://github.com/astral-sh/uv). RabbitMQ and SeaweedFS run from the Docker Compose files of the sibling services:

```bash
docker compose -f ../server/docker-compose.yml up -d rabbitmq
docker compose -f ../web_builder/docker-compose.yml up -d seaweedfs
```

```bash
cp .env.example .env
make install
make serve
```

The server listens on `http://127.0.0.1:5001`. Run `make help` for all commands.

See `AGENTS.md` for engineering rules and `architecture.md` for the system design.
