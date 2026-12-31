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
make dev
make serve
```

## Preview manager design:

![preview_manager_design](preview_manager_architecture.png)
