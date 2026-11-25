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


get_store_draft_repository_s3_key = get_store_s3_key
