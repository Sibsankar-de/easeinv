def _get_store_prefix(store_id: str) -> str:
    return f"web_stores/store-{store_id}"


def get_draft_repository_s3_key(store_id: str) -> str:
    return f"{_get_store_prefix(store_id)}/draft/repository.zip"


def get_development_env_s3_key(store_id: str) -> str:
    return f"{_get_store_prefix(store_id)}/environments/development/.env"
