import unittest
import zipfile
from io import BytesIO
from unittest.mock import AsyncMock, MagicMock, call

from src.services.port_allocator import PortAllocator
from src.services.preview_container import (
    PortInUseError,
    PreviewContainer,
    PreviewContainerError,
)
from src.services.preview_manager import PreviewManager

STORE_KEY = "store_ab12cd34"


class TestPreviewManager(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        repository = BytesIO()
        with zipfile.ZipFile(repository, "w") as archive:
            archive.writestr("package.json", "{}")
        self.objects: dict[str, bytes] = {
            "web_stores/store-1/draft/repository.zip": repository.getvalue(),
            "web_stores/store-1/environments/development/.env": b"KEY=value\n",
        }
        s3_client = MagicMock()
        s3_client.get_object.side_effect = lambda Bucket, Key: {
            "Body": BytesIO(self.objects[Key])
        }
        self.container = AsyncMock(spec=PreviewContainer)
        self.port_allocator = PortAllocator(start=3000, end=3001)
        self.manager = PreviewManager(
            s3_client=s3_client,
            bucket_name="web-builder",
            container=self.container,
            port_allocator=self.port_allocator,
            wildcard_url="http://*.preview.localhost:8090",
        )

    async def test_start_preview_runs_and_publishes_the_store(self) -> None:
        url = await self.manager.start_preview("1", STORE_KEY)

        self.assertEqual(url, f"http://{STORE_KEY}.preview.localhost:8090")
        self.assertEqual(
            [name for name, _, _ in self.container.method_calls],
            ["remove", "create", "install_dependencies", "start", "publish"],
        )
        self.container.publish.assert_awaited_once_with(
            STORE_KEY, f"{STORE_KEY}.preview.localhost", 3000
        )

        archive = self.container.create.await_args.args[1]
        with zipfile.ZipFile(BytesIO(archive)) as repository:
            self.assertEqual(repository.read(".env"), b"KEY=value\n")
            self.assertIn("package.json", repository.namelist())

    async def test_restored_previews_keep_their_ports(self) -> None:
        self.container.list_running.return_value = {"store_00000000": 3000}

        self.assertEqual(await self.manager.restore_previews(), ["store_00000000"])
        await self.manager.start_preview("1", STORE_KEY)

        self.container.start.assert_awaited_once_with(STORE_KEY, 3001)

    async def test_start_preview_skips_ports_in_use(self) -> None:
        self.container.start.side_effect = [PortInUseError(), None]

        await self.manager.start_preview("1", STORE_KEY)

        self.assertEqual(
            self.container.start.await_args_list,
            [call(STORE_KEY, 3000), call(STORE_KEY, 3001)],
        )

    async def test_failed_start_removes_preview_and_releases_port(self) -> None:
        self.container.start.side_effect = PreviewContainerError()

        with self.assertRaises(PreviewContainerError):
            await self.manager.start_preview("1", STORE_KEY)

        self.assertEqual(self.container.remove.await_count, 2)
        self.container.publish.assert_not_awaited()
        self.assertEqual(self.port_allocator.allocate("store_00000000"), 3000)

    async def test_missing_archive_keeps_the_running_preview(self) -> None:
        self.objects.clear()

        with self.assertRaises(KeyError):
            await self.manager.start_preview("1", STORE_KEY)

        self.container.remove.assert_not_awaited()

    async def test_invalid_store_key_is_rejected(self) -> None:
        for store_key in ("", "root", "store_../../etc", "store_AB12CD34"):
            with self.subTest(store_key), self.assertRaises(ValueError):
                await self.manager.stop_preview(store_key)

        self.container.remove.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
