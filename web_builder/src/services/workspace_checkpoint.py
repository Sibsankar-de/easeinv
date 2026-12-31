import io
import os
from pathlib import Path

from botocore.client import BaseClient
from botocore.exceptions import BotoCoreError, ClientError

from src.services.command_execution import (
    CommandExecutionError,
    CommandExecutionManager,
)
from src.utils.store import get_checkpoint_s3_key

_PATCH_FILE = "checkpoint.patch"
_ENV_FILE = ".env"

# A separate index keeps the repository's own index, and so `git diff`, unchanged.
_SAVE_SCRIPT = f"""
set -e
export GIT_INDEX_FILE="$PWD/../checkpoint.index"
rm -f "$GIT_INDEX_FILE" ../{_PATCH_FILE}
git read-tree "$1"
git add -A
git reset -q "$1" -- {_ENV_FILE}
git diff --cached --binary --no-ext-diff --no-textconv --output=../{_PATCH_FILE} "$1"
rm -f "$GIT_INDEX_FILE"
"""
_RESTORE_SCRIPT = (
    f"if [ -s ../{_PATCH_FILE} ]; then "
    f"git apply --binary --whitespace=nowarn ../{_PATCH_FILE}; fi"
)


class WorkspaceCheckpointError(Exception):
    pass


class WorkspaceCheckpoint:
    """
    Keeps the unfinished changes of a job in S3, because the workspace is removed after
    every attempt. The changes are stored as a patch on top of the job's base commit.
    """

    def __init__(
        self,
        s3_client: BaseClient,
        command_executor: CommandExecutionManager,
        bucket: str,
    ) -> None:
        self._s3_client = s3_client
        self._command_executor = command_executor
        self._bucket = bucket

    async def save(
        self, job_id: str, store_id: str, repo_dir: Path, base_commit: str
    ) -> None:
        await self._run_script(_SAVE_SCRIPT, repo_dir, store_id, base_commit)
        files = {
            _PATCH_FILE: repo_dir.parent / _PATCH_FILE,
            _ENV_FILE: repo_dir / _ENV_FILE,
        }
        try:
            for name, path in files.items():
                content = self._read_without_links(path)
                if content is not None:
                    self._s3_client.put_object(
                        Bucket=self._bucket,
                        Key=get_checkpoint_s3_key(store_id, job_id, name),
                        Body=content,
                    )
        except (BotoCoreError, ClientError, OSError) as error:
            raise WorkspaceCheckpointError(
                f"Failed to save checkpoint of job {job_id}: {error}"
            ) from error

    async def restore(self, job_id: str, store_id: str, repo_dir: Path) -> None:
        """Expects a freshly extracted repository at the job's base commit."""
        patch = self._download(job_id, store_id, _PATCH_FILE)
        if patch is None:
            raise WorkspaceCheckpointError(f"No checkpoint found for job {job_id}")
        (repo_dir.parent / _PATCH_FILE).write_bytes(patch)
        env = self._download(job_id, store_id, _ENV_FILE)
        if env is not None:
            (repo_dir / _ENV_FILE).write_bytes(env)

        await self._command_executor.create_store_user(store_id)
        await self._run_script(_RESTORE_SCRIPT, repo_dir, store_id)

    def delete(self, job_id: str, store_id: str) -> None:
        try:
            for name in (_PATCH_FILE, _ENV_FILE):
                self._s3_client.delete_object(
                    Bucket=self._bucket,
                    Key=get_checkpoint_s3_key(store_id, job_id, name),
                )
        except (BotoCoreError, ClientError) as error:
            raise WorkspaceCheckpointError(
                f"Failed to delete checkpoint of job {job_id}: {error}"
            ) from error

    async def _run_script(
        self, script: str, repo_dir: Path, store_id: str, *args: str
    ) -> None:
        try:
            result = await self._command_executor.execute(
                ["bash", "-c", script, "_", *args], cwd=repo_dir, store_id=store_id
            )
        except CommandExecutionError as error:
            raise WorkspaceCheckpointError(str(error)) from error
        if result.exit_code != 0:
            raise WorkspaceCheckpointError(
                f"Checkpoint command failed for store {store_id}: {result.stderr}"
            )

    def _download(self, job_id: str, store_id: str, name: str) -> bytes | None:
        buffer = io.BytesIO()
        try:
            self._s3_client.download_fileobj(
                Bucket=self._bucket,
                Key=get_checkpoint_s3_key(store_id, job_id, name),
                Fileobj=buffer,
            )
        except ClientError as error:
            if error.response.get("Error", {}).get("Code") in ("404", "NoSuchKey"):
                return None
            raise WorkspaceCheckpointError(
                f"Failed to read checkpoint of job {job_id}: {error}"
            ) from error
        except BotoCoreError as error:
            raise WorkspaceCheckpointError(
                f"Failed to read checkpoint of job {job_id}: {error}"
            ) from error
        return buffer.getvalue()

    @staticmethod
    def _read_without_links(path: Path) -> bytes | None:
        """The agent can replace these files with links to files of the host."""
        try:
            descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
        except FileNotFoundError:
            return None
        with os.fdopen(descriptor, "rb") as file:
            return file.read()
