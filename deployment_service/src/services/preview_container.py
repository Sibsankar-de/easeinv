import asyncio

PORT_IN_USE_EXIT_CODE = 98


class PreviewContainerError(Exception):
    pass


class PortInUseError(PreviewContainerError):
    pass


class PreviewContainer:
    def __init__(self, container_name: str) -> None:
        self.container_name: str = container_name

    async def create(self, store_key: str, archive: bytes) -> None:
        await self._run_as_root("create_preview.sh", store_key)
        await self._run_as_store(store_key, "extract_repository.sh", stdin=archive)

    async def install_dependencies(self, store_key: str) -> None:
        await self._run_as_store(store_key, "install_dependencies.sh")

    async def start(self, store_key: str, port: int) -> None:
        await self._run_as_store(store_key, "start_preview.sh", str(port))

    async def publish(self, store_key: str, host: str, port: int) -> None:
        await self._run_as_root("publish_preview.sh", store_key, host, str(port))

    async def remove(self, store_key: str) -> None:
        await self._run_as_root("remove_preview.sh", store_key)

    async def list_running(self) -> dict[str, int]:
        output = await self._run_as_root("list_previews.sh")
        previews = (line.split() for line in output.splitlines())
        return {store_key: int(port) for store_key, port in previews}

    async def _run_as_root(self, script: str, *args: str) -> str:
        return await self._run_script(["-u", "0"], script, args)

    async def _run_as_store(
        self, store_key: str, script: str, *args: str, stdin: bytes = b""
    ) -> None:
        options = ["-u", store_key, "-w", f"/previews/{store_key}"]
        await self._run_script(options, script, args, stdin)

    async def _run_script(
        self,
        options: list[str],
        script: str,
        args: tuple[str, ...],
        stdin: bytes = b"",
    ) -> str:
        try:
            process = await asyncio.create_subprocess_exec(
                "docker",
                "exec",
                "-i",
                *options,
                self.container_name,
                f"/scripts/{script}",
                *args,
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
        except FileNotFoundError as error:
            raise PreviewContainerError("docker executable not found on host") from error

        output_bytes, _ = await process.communicate(stdin)
        output = output_bytes.decode("utf-8", errors="replace")
        if process.returncode == PORT_IN_USE_EXIT_CODE:
            raise PortInUseError(f"{script} failed: port is already in use")
        if process.returncode != 0:
            raise PreviewContainerError(
                f"{script} failed with exit code {process.returncode}: {output}"
            )
        return output
