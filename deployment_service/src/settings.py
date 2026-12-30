from urllib.parse import quote

from pydantic import computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    LOG_LEVEL: str = "INFO"

    SERVER_HOST: str = "127.0.0.1"
    SERVER_PORT: int = 5001

    S3_ENDPOINT_URL: str = "http://localhost:8334"
    S3_ACCESS_KEY_ID: str = "admin"
    S3_SECRET_ACCESS_KEY: str = "secret"
    S3_REGION_NAME: str = "us-east-1"
    S3_BUCKET_NAME: str = "web-builder"

    RABBITMQ_HOST: str = "localhost"
    RABBITMQ_PORT: int = 5672
    RABBITMQ_USER: str = "admin"
    RABBITMQ_PASSWORD: str = "admin"

    @computed_field(repr=False)
    @property
    def RABBITMQ_CONNECTION_URI(self) -> str:
        user = quote(self.RABBITMQ_USER, safe="")
        password = quote(self.RABBITMQ_PASSWORD, safe="")
        return f"amqp://{user}:{password}@{self.RABBITMQ_HOST}:{self.RABBITMQ_PORT}"

    DEPLOYMENT_JOB_QUEUE: str = "deployment_job_queue"
    DEPLOYMENT_EVENT_QUEUE: str = "deployment_event_queue"
    RABBITMQ_RETRY_DELAY_MS: int = 5000

    PREVIEW_CONTAINER_NAME: str = "easeinv-preview"
    PREVIEW_WILDCARD_URL: str = "http://*.preview.localhost:8090"
    PREVIEW_PORT_START: int = 3000
    PREVIEW_PORT_END: int = 30000


settings = Settings()
