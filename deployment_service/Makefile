.PHONY: help install dev dev-down serve test lint lint-fix

.DEFAULT_GOAL := help

help:
	@echo "Available commands:"
	@echo "  make install              Install dependencies"
	@echo "  make dev                  Build and start the preview container"
	@echo "  make dev-down             Stop the preview container"
	@echo "  make serve                Start the server"
	@echo "  make test                 Run all tests"
	@echo "  make test FILE=<module>   Run one test module, e.g. tests.test_s3_config"
	@echo "  make lint                 Check code with ruff"
	@echo "  make lint-fix             Fix lint issues with ruff"

install:
	uv sync

dev:
	docker compose up -d --build

dev-down:
	docker compose down

serve:
	uv run python main.py

test:
	@if [ -n "$(FILE)" ]; then \
		uv run python -m unittest $(FILE); \
	else \
		uv run python -m unittest discover tests; \
	fi

lint:
	uv run ruff check .

lint-fix:
	uv run ruff check --fix .
