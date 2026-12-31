from typing import Any

import httpx

from src.settings import Settings, settings
from src.utils.store import StoreEnvironment

_WORKER_STORE_KEYS_PATH = "/backend/api/v1/worker/store-keys"
_WORKER_STORE_PATH = "/backend/api/v1/worker/store"
_WORKER_JOBS_PATH = "/backend/api/v1/worker/jobs"
_DEFAULT_TIMEOUT_SECONDS = 30.0


class EaseinvApiError(Exception):
    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code: int | None = status_code


def _strip_store_prefix(store_id: str) -> str:
    cleaned = store_id.strip()
    if cleaned.lower().startswith("store-"):
        return cleaned[6:]
    return cleaned


class EaseinvClient:
    def __init__(
        self,
        http_client: httpx.AsyncClient | None = None,
        app_settings: Settings = settings,
    ) -> None:
        self.http_client: httpx.AsyncClient | None = http_client
        self.settings: Settings = app_settings

    async def get_or_create_store_key(self, store_id: str) -> str:
        data = await self._request(
            "POST",
            f"{_WORKER_STORE_KEYS_PATH}/{_strip_store_prefix(store_id)}",
            json={"environment": StoreEnvironment.DEVELOPMENT.name},
        )
        key = data.get("key")
        if not isinstance(key, str) or not key.strip():
            raise EaseinvApiError(
                f"Store key response missing 'data.key' for store {store_id}"
            )
        return key.strip()

    async def get_store_details(self, store_id: str) -> dict[str, Any]:
        return await self._request(
            "GET", f"{_WORKER_STORE_PATH}/{_strip_store_prefix(store_id)}"
        )

    async def start_job(self, job_id: str, retry_count: int) -> bool:
        """Marks the job as running; false when the server has already ended it."""
        try:
            await self._request(
                "POST",
                f"{_WORKER_JOBS_PATH}/{job_id}/start",
                json={"retryCount": retry_count},
            )
        except EaseinvApiError as error:
            if error.status_code == httpx.codes.CONFLICT:
                return False
            raise
        return True

    async def _request(
        self,
        method: str,
        path: str,
        json: dict[str, str | int] | None = None,
    ) -> dict[str, Any]:
        url = f"{self.settings.EASEINV_API_URL.rstrip('/')}{path}"
        headers = {"Authorization": f"Bearer {self.settings.EASEINV_WORKER_AUTH_TOKEN}"}
        try:
            if self.http_client is not None:
                response = await self.http_client.request(
                    method, url, headers=headers, json=json
                )
            else:
                async with httpx.AsyncClient(
                    timeout=_DEFAULT_TIMEOUT_SECONDS
                ) as client:
                    response = await client.request(
                        method, url, headers=headers, json=json
                    )
        except httpx.HTTPError as error:
            raise EaseinvApiError(f"{method} {path} failed: {error}") from error

        try:
            body = response.json()
        except ValueError:
            body = None
        if not isinstance(body, dict):
            body = {}

        if response.status_code >= 400:
            detail = body.get("message") or body.get("messege") or response.text
            raise EaseinvApiError(
                f"{method} {path} failed ({response.status_code}): {detail}",
                status_code=response.status_code,
            )

        data = body.get("data")
        if not isinstance(data, dict):
            raise EaseinvApiError(f"{method} {path} returned no data")
        return data
