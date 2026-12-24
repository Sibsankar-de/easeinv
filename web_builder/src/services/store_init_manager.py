import shutil
from pathlib import Path

from botocore.client import BaseClient
from botocore.exceptions import BotoCoreError, ClientError
import httpx

from src.schemas.job import Job
from src.services.command_execution import CommandExecutionManager
from src.settings import Settings, settings
from src.tools.create_zip import CreateZipTool
from src.utils.logger import get_logger
from src.utils.store import (
    StoreEnvironment,
    get_store_env_s3_key,
    get_store_s3_key,
    normalize_store_id,
    resolve_store_env_path,
)

logger = get_logger(__name__)

_WORKER_STORE_KEYS_PATH = "/backend/api/v1/worker/store-keys"
_DEFAULT_TIMEOUT_SECONDS = 30.0
_ENV_API_URL_KEY = "EASEINV_API_URL"
_ENV_STORE_API_KEY = "STORE_API_KEY"


class StoreInitError(Exception):
    pass


def _strip_store_prefix(store_id: str) -> str:
    cleaned = store_id.strip()
    if cleaned.lower().startswith("store-"):
        return cleaned[6:]
    return cleaned


def _build_env_content(existing_content: str, updates: dict[str, str]) -> str:
    lines: list[str] = []
    if existing_content:
        for line in existing_content.splitlines():
            key = line.split("=", 1)[0].strip()
            if key in updates:
                continue
            lines.append(line)

    for key, value in updates.items():
        lines.append(f"{key}={value}")

    return "\n".join(lines) + "\n"


class StoreInitManager:
    def __init__(
        self,
        command_executor: CommandExecutionManager,
        s3_client: BaseClient,
        zip_tool: CreateZipTool | None = None,
        http_client: httpx.AsyncClient | None = None,
        app_settings: Settings = settings,
    ) -> None:
        self.command_executor: CommandExecutionManager = command_executor
        self.s3_client: BaseClient = s3_client
        self.zip_tool: CreateZipTool = (
            zip_tool if zip_tool is not None else CreateZipTool()
        )
        self.http_client: httpx.AsyncClient | None = http_client
        self.settings: Settings = app_settings

    async def init_store(self, job: Job) -> None:
        self._validate_settings()

        workspace_root = Path(self.settings.WORKSPACE_DIR).resolve()
        store_folder_name = normalize_store_id(job.store_id)
        store_workspace = workspace_root / store_folder_name
        store_workspace.mkdir(parents=True, exist_ok=True)

        await self.command_executor.create_store_user(job.store_id)

        clone_dir = store_workspace / "easeinv"
        if clone_dir.exists():
            shutil.rmtree(clone_dir)

        repo_dir = store_workspace / "repository"
        if repo_dir.exists():
            shutil.rmtree(repo_dir)

        clone_res = await self.command_executor.execute(
            [
                "git",
                "clone",
                "--depth",
                "1",
                "--filter=blob:none",
                "--sparse",
                self.settings.STARTER_REPO_URL,
                "easeinv",
            ],
            cwd=store_workspace,
            store_id=job.store_id,
        )
        if clone_res.exit_code != 0:
            raise StoreInitError(f"git clone failed: {clone_res.stderr}")

        template_dir_name = self.settings.STARTER_TEMPLATE_DIR
        sparse_res = await self.command_executor.execute(
            ["git", "sparse-checkout", "set", template_dir_name],
            cwd=clone_dir,
            store_id=job.store_id,
        )
        if sparse_res.exit_code != 0:
            raise StoreInitError(f"git sparse-checkout failed: {sparse_res.stderr}")

        template_source = clone_dir / template_dir_name
        if not template_source.exists():
            raise StoreInitError(
                f"Template directory '{template_dir_name}' not found after sparse-checkout"
            )

        shutil.move(str(template_source), str(repo_dir))

        if clone_dir.exists():
            shutil.rmtree(clone_dir)

        git_dir = repo_dir / ".git"
        if git_dir.exists():
            if git_dir.is_dir():
                shutil.rmtree(git_dir)
            else:
                git_dir.unlink()

        store_key = await self._create_store_key(job.store_id)
        self._initialize_environments(job.store_id, repo_dir, store_key)

        git_init_res = await self.command_executor.execute(
            ["git", "init"],
            cwd=repo_dir,
            store_id=job.store_id,
        )
        if git_init_res.exit_code != 0:
            raise StoreInitError(f"git init failed: {git_init_res.stderr}")

        git_add_res = await self.command_executor.execute(
            ["git", "add", "-A"],
            cwd=repo_dir,
            store_id=job.store_id,
        )
        if git_add_res.exit_code != 0:
            raise StoreInitError(f"git add failed: {git_add_res.stderr}")

        git_user = self.settings.GIT_USER
        git_commit_res = await self.command_executor.execute(
            [
                "git",
                "-c",
                f"user.name={git_user}",
                "-c",
                f"user.email={git_user}",
                "commit",
                "-m",
                "Project initialized",
            ],
            cwd=repo_dir,
            store_id=job.store_id,
        )
        if git_commit_res.exit_code != 0:
            raise StoreInitError(f"git commit failed: {git_commit_res.stderr}")

        git_clean_res = await self.command_executor.execute(
            ["git", "clean", "-fdX"],
            cwd=repo_dir,
            store_id=job.store_id,
        )
        if git_clean_res.exit_code != 0:
            raise StoreInitError(f"git clean failed: {git_clean_res.stderr}")

        zip_path = store_workspace / "repository.zip"
        if zip_path.exists():
            zip_path.unlink()

        await self.zip_tool(source_dir=repo_dir, output_zip=zip_path)

        s3_key = get_store_s3_key(job.store_id)
        try:
            self.s3_client.upload_file(
                Filename=str(zip_path),
                Bucket=self.settings.S3_BUCKET_NAME,
                Key=s3_key,
            )
        except (BotoCoreError, ClientError) as error:
            raise StoreInitError(
                f"S3 upload failed for key {s3_key}: {error}"
            ) from error

        logger.info(
            f"Store initialization completed for store {job.store_id} at {s3_key}"
        )

    def _validate_settings(self) -> None:
        if not self.settings.STARTER_REPO_URL:
            raise StoreInitError("STARTER_REPO_URL is not configured")
        if not self.settings.EASEINV_API_URL:
            raise StoreInitError("EASEINV_API_URL is not configured")
        if not self.settings.EASEINV_WORKER_AUTH_TOKEN:
            raise StoreInitError("EASEINV_WORKER_AUTH_TOKEN is not configured")

    async def _create_store_key(self, store_id: str) -> str:
        base_url = self.settings.EASEINV_API_URL.rstrip("/")
        raw_store_id = _strip_store_prefix(store_id)
        url = f"{base_url}{_WORKER_STORE_KEYS_PATH}/{raw_store_id}"
        headers = {
            "Authorization": f"Bearer {self.settings.EASEINV_WORKER_AUTH_TOKEN}",
            "Content-Type": "application/json",
        }

        try:
            payload = {"environment": StoreEnvironment.DEVELOPMENT.name}
            if self.http_client is not None:
                response = await self.http_client.post(
                    url, headers=headers, json=payload
                )
            else:
                async with httpx.AsyncClient(
                    timeout=_DEFAULT_TIMEOUT_SECONDS
                ) as client:
                    response = await client.post(url, headers=headers, json=payload)
        except httpx.HTTPError as error:
            raise StoreInitError(
                f"Failed to create store key for store {store_id}: {error}"
            ) from error

        try:
            body = response.json()
        except ValueError:
            body = {}

        if response.status_code >= 400:
            detail = (
                (body.get("message") or body.get("messege"))
                if isinstance(body, dict)
                else None
            ) or response.text
            raise StoreInitError(
                f"Store key creation failed ({response.status_code}): {detail}"
            )

        data = body.get("data") if isinstance(body, dict) else None
        key = data.get("key") if isinstance(data, dict) else None
        if not isinstance(key, str) or not key.strip():
            raise StoreInitError(
                f"Store key response missing 'data.key' for store {store_id}"
            )
        return key.strip()

    def _initialize_environments(
        self,
        store_id: str,
        repo_dir: Path,
        store_key: str,
    ) -> None:
        repo_env = repo_dir / ".env"
        existing_content = ""
        if repo_env.is_file():
            existing_content = repo_env.read_text(encoding="utf-8")
            repo_env.unlink()

        base_url = self.settings.EASEINV_API_URL.rstrip("/")
        dev_env_content = _build_env_content(
            existing_content,
            {
                _ENV_API_URL_KEY: base_url,
                _ENV_STORE_API_KEY: store_key,
            },
        )
        dev_env_bytes = dev_env_content.encode("utf-8")

        dev_env_path = resolve_store_env_path(
            store_id,
            environment=StoreEnvironment.DEVELOPMENT,
            workspace_dir=self.settings.WORKSPACE_DIR,
        )
        dev_env_path.parent.mkdir(parents=True, exist_ok=True)
        dev_env_path.write_bytes(dev_env_bytes)

        prod_env_path = resolve_store_env_path(
            store_id,
            environment=StoreEnvironment.PRODUCTION,
            workspace_dir=self.settings.WORKSPACE_DIR,
        )
        prod_env_path.parent.mkdir(parents=True, exist_ok=True)
        prod_env_path.write_bytes(b"")

        bucket = self.settings.S3_BUCKET_NAME
        try:
            self.s3_client.put_object(
                Bucket=bucket,
                Key=get_store_env_s3_key(
                    store_id, environment=StoreEnvironment.DEVELOPMENT
                ),
                Body=dev_env_bytes,
            )
            self.s3_client.put_object(
                Bucket=bucket,
                Key=get_store_env_s3_key(
                    store_id, environment=StoreEnvironment.PRODUCTION
                ),
                Body=b"",
            )
        except (BotoCoreError, ClientError) as error:
            raise StoreInitError(
                f"S3 environment initialization failed for store {store_id}: {error}"
            ) from error
