import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from src.services.preview_container import (
    PortInUseError,
    PreviewContainer,
    PreviewContainerError,
)


class TestPreviewContainer(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.process = MagicMock(returncode=0)
        self.process.communicate = AsyncMock(return_value=(b"", None))
        patcher = patch(
            "src.services.preview_container.asyncio.create_subprocess_exec",
            AsyncMock(return_value=self.process),
        )
        patcher.start()
        self.addCleanup(patcher.stop)
        self.container = PreviewContainer("preview")

    async def test_list_running_parses_store_keys_and_ports(self) -> None:
        self.process.communicate.return_value = (
            b"store_ab12cd34 3000\nstore_00000000 3001\n",
            None,
        )

        self.assertEqual(
            await self.container.list_running(),
            {"store_ab12cd34": 3000, "store_00000000": 3001},
        )

    async def test_list_running_without_previews(self) -> None:
        self.assertEqual(await self.container.list_running(), {})

    async def test_failed_script_raises_its_output(self) -> None:
        self.process.returncode = 1
        self.process.communicate.return_value = (b"npm failed", None)

        with self.assertRaisesRegex(PreviewContainerError, "npm failed"):
            await self.container.install_dependencies("store_ab12cd34")

    async def test_used_port_raises_port_in_use(self) -> None:
        self.process.returncode = 98

        with self.assertRaises(PortInUseError):
            await self.container.start("store_ab12cd34", 3000)


if __name__ == "__main__":
    unittest.main()
