import asyncio
import re
import zipfile
from io import BytesIO
from urllib.parse import urlsplit
from weakref import WeakValueDictionary

from botocore.client import BaseClient

from src.config.s3 import get_s3_client
from src.services.port_allocator import PortAllocator
from src.services.preview_container import PortInUseError, PreviewContainer
from src.settings import Settings, settings
from src.utils.logger import get_logger
from src.utils.store import get_development_env_s3_key, get_draft_repository_s3_key

logger = get_logger(__name__)

STORE_KEY_PATTERN = re.compile(r"store_[0-9a-f]{8}")


class PreviewManager:
    def __init__(
        self,
        s3_client: BaseClient,
        bucket_name: str,
        container: PreviewContainer,
        port_allocator: PortAllocator,
        wildcard_url: str,
    ) -> None:
        self._s3_client: BaseClient = s3_client
        self._bucket_name: str = bucket_name
        self._container: PreviewContainer = container
        self._port_allocator: PortAllocator = port_allocator
        self._wildcard_url: str = wildcard_url
        self._store_locks: WeakValueDictionary[str, asyncio.Lock] = (
            WeakValueDictionary()
        )

    @classmethod
    def from_settings(cls, app_settings: Settings = settings) -> "PreviewManager":
        return cls(
            s3_client=get_s3_client(),
            bucket_name=app_settings.S3_BUCKET_NAME,
            container=PreviewContainer(app_settings.PREVIEW_CONTAINER_NAME),
            port_allocator=PortAllocator(
                app_settings.PREVIEW_PORT_START, app_settings.PREVIEW_PORT_END
            ),
            wildcard_url=app_settings.PREVIEW_WILDCARD_URL,
        )

    async def restore_previews(self) -> list[str]:
        """Takes over the previews that an earlier run of the service left running."""
        previews = await self._container.list_running()
        for store_key, port in previews.items():
            self._port_allocator.reserve(store_key, port)
        return list(previews)

    async def start_preview(self, store_id: str, store_key: str) -> str:
        async with self._get_store_lock(store_key):
            archive = await asyncio.to_thread(self._load_archive, store_id)
            await self._remove(store_key)
            try:
                url = await self._deploy(store_key, archive)
            except BaseException:
                await self._remove(store_key)
                raise

        logger.info(f"Preview of store {store_id} is running at {url}")
        return url

    async def stop_preview(self, store_key: str) -> None:
        async with self._get_store_lock(store_key):
            await self._remove(store_key)

    async def _deploy(self, store_key: str, archive: bytes) -> str:
        await self._container.create(store_key, archive)
        await self._container.install_dependencies(store_key)
        port = await self._start_on_free_port(store_key)

        url = self._wildcard_url.replace("*", store_key)
        await self._container.publish(store_key, urlsplit(url).hostname, port)
        return url

    async def _start_on_free_port(self, store_key: str) -> int:
        while True:
            port = self._port_allocator.allocate(store_key)
            try:
                await self._container.start(store_key, port)
                return port
            except PortInUseError:
                logger.warning(f"Preview port {port} is taken by another process")
                self._port_allocator.mark_unusable(port)

    async def _remove(self, store_key: str) -> None:
        await self._container.remove(store_key)
        self._port_allocator.release(store_key)

    def _load_archive(self, store_id: str) -> bytes:
        archive = BytesIO(self._read_object(get_draft_repository_s3_key(store_id)))
        with zipfile.ZipFile(archive, "a") as repository:
            repository.writestr(
                ".env", self._read_object(get_development_env_s3_key(store_id))
            )
        return archive.getvalue()

    def _read_object(self, key: str) -> bytes:
        response = self._s3_client.get_object(Bucket=self._bucket_name, Key=key)
        return response["Body"].read()

    def _get_store_lock(self, store_key: str) -> asyncio.Lock:
        # The key becomes a system user, a path removed as root, and an nginx host.
        if not STORE_KEY_PATTERN.fullmatch(store_key):
            raise ValueError(f"Invalid store key '{store_key}'")
        return self._store_locks.setdefault(store_key, asyncio.Lock())
