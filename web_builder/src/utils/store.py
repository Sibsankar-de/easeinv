import os
from enum import StrEnum
from pathlib import Path
from botocore.client import BaseClient

from src.settings import settings


class StoreEnvironment(StrEnum):
    DEVELOPMENT = "development"
    PRODUCTION = "production"


def normalize_store_id(store_id: str) -> str:
    cleaned = store_id.strip()
    return cleaned if cleaned.lower().startswith("store-") else f"store-{cleaned}"


def resolve_repo_dir(
    store_id: str,
    workspace_dir: str | Path | None = None,
) -> Path:
    base_dir = workspace_dir if workspace_dir is not None else settings.WORKSPACE_DIR
    store_folder = normalize_store_id(store_id)
    return Path(base_dir).resolve() / store_folder / "repository"


def resolve_store_env_path(
    store_id: str,
    environment: StoreEnvironment = StoreEnvironment.DEVELOPMENT,
    workspace_dir: str | Path | None = None,
    filename: str = ".env",
) -> Path:
    base_dir = workspace_dir if workspace_dir is not None else settings.WORKSPACE_DIR
    store_folder = normalize_store_id(store_id)
    return (
        Path(base_dir).resolve()
        / store_folder
        / "environments"
        / environment
        / filename
    )


get_store_folder_name = normalize_store_id


def get_store_s3_key(
    store_id: str,
    stage: str = "draft",
    filename: str = "repository.zip",
) -> str:
    folder = normalize_store_id(store_id)
    return f"web_stores/{folder}/{stage}/{filename}"


def get_store_env_s3_key(
    store_id: str,
    environment: StoreEnvironment = StoreEnvironment.DEVELOPMENT,
    filename: str = ".env",
) -> str:
    folder = normalize_store_id(store_id)
    return f"web_stores/{folder}/environments/{environment}/{filename}"


def get_checkpoint_s3_key(store_id: str, job_id: str, filename: str) -> str:
    folder = normalize_store_id(store_id)
    return f"web_stores/{folder}/checkpoints/{job_id}/{filename}"


def remove_external_symlinks(repo_dir: Path) -> None:
    """Agents can create links, and the host would follow them out of the repository."""
    root = repo_dir.resolve()
    for current, dirs, files in os.walk(root):
        for name in [*dirs, *files]:
            path = Path(current) / name
            if path.is_symlink() and not path.resolve().is_relative_to(root):
                path.unlink()


def move_env_to_s3(
    s3_client: BaseClient,
    bucket: str,
    store_id: str,
    repo_dir: Path,
    environment: StoreEnvironment = StoreEnvironment.DEVELOPMENT,
) -> bool:
    env_file = repo_dir / ".env"
    if not env_file.is_file():
        return False

    env_key = get_store_env_s3_key(store_id, environment=environment)
    s3_client.put_object(
        Bucket=bucket,
        Key=env_key,
        Body=env_file.read_bytes(),
    )
    env_file.unlink()
    return True


get_store_draft_repository_s3_key = get_store_s3_key
