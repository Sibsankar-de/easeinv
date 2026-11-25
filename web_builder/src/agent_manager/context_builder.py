from pathlib import Path

from src.agent_manager.schemas import StoreContext
from src.settings import Settings, settings
from src.utils.logger import get_logger
from src.utils.store import normalize_store_id

logger = get_logger(__name__)

_GUIDELINES_PATH = Path(__file__).parent.parent / "prompt" / "agent-guidelines.md"


class ContextBuildError(Exception):
    pass


class ContextBuilder:
    _REQUIRED_FILES = ("design.md", "changelog.md", "architecture.md")

    def __init__(self, app_settings: Settings = settings) -> None:
        self._settings = app_settings

    async def build(self, store_id: str, prompt: str) -> StoreContext:
        store_folder = normalize_store_id(store_id)
        repo_dir = Path(self._settings.WORKSPACE_DIR).resolve() / store_folder / "repository"

        design = self._read_file(repo_dir / "design.md", "design.md", store_id)
        changelog = self._read_file(repo_dir / "changelog.md", "changelog.md", store_id)
        architecture = self._read_file(repo_dir / "architecture.md", "architecture.md", store_id)
        agent_guidelines = self._read_file(_GUIDELINES_PATH, "agent-guidelines.md", store_id)

        logger.info(f"StoreContext built for store {store_id}")
        return StoreContext(
            store_id=store_id,
            prompt=prompt,
            design=design,
            changelog=changelog,
            architecture=architecture,
            agent_guidelines=agent_guidelines,
        )

    def _read_file(self, path: Path, label: str, store_id: str) -> str:
        if not path.exists():
            raise ContextBuildError(
                f"Required file '{label}' not found for store {store_id} at {path}"
            )
        return path.read_text(encoding="utf-8")

    @staticmethod
    def _resolve_store_folder(store_id: str) -> str:
        return normalize_store_id(store_id)
