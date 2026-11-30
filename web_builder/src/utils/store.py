from pathlib import Path
from botocore.client import BaseClient


def normalize_store_id(store_id: str) -> str:
    cleaned = store_id.strip()
    return cleaned if cleaned.lower().startswith("store-") else f"store-{cleaned}"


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
    environment: str = "development",
    filename: str = ".env",
) -> str:
    folder = normalize_store_id(store_id)
    return f"web_stores/{folder}/environments/{environment}/{filename}"


def move_env_to_s3(
    s3_client: BaseClient,
    bucket: str,
    store_id: str,
    repo_dir: Path,
    environment: str = "development",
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
