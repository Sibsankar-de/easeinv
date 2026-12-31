from pathlib import Path

from src.agent_manager.schemas import StoreContext
from src.settings import Settings, settings
from src.utils.logger import get_logger
from src.utils.store import normalize_store_id, resolve_repo_dir

logger = get_logger(__name__)

_PROMPT_DIR = Path(__file__).parent.parent / "prompt"
_GUIDELINES_PATH = _PROMPT_DIR / "agent-guidelines.md"
_STORE_ARCHITECTURE_PATH = _PROMPT_DIR / "store-architecture.md"


_MAX_CHANGELOG_CHARS = 4_000


class ContextBuildError(Exception):
    pass


class ContextBuilder:
    _REQUIRED_FILES = ("design.md", "changelog.md")

    def __init__(self, app_settings: Settings = settings) -> None:
        self._settings = app_settings

    async def build(self, store_id: str, prompt: str) -> StoreContext:
        repo_dir = resolve_repo_dir(store_id, self._settings.WORKSPACE_DIR)

        design = self._read_file(repo_dir / "design.md", "design.md", store_id)
        changelog = self._read_file(repo_dir / "changelog.md", "changelog.md", store_id)
        architecture = self._read_file(
            _STORE_ARCHITECTURE_PATH, "store-architecture.md", store_id
        )
        agent_guidelines = self._read_file(_GUIDELINES_PATH, "agent-guidelines.md", store_id)

        logger.info(f"StoreContext built for store {store_id}")
        return StoreContext(
            store_id=store_id,
            prompt=prompt,
            design=design,
            changelog=self._keep_latest_entries(changelog),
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
    def _keep_latest_entries(changelog: str) -> str:
        """The changelog grows with every job, and every agent step pays for its length."""
        if len(changelog) <= _MAX_CHANGELOG_CHARS:
            return changelog
        return f"[Older entries left out]\n{changelog[-_MAX_CHANGELOG_CHARS:]}"

    @staticmethod
    def _resolve_store_folder(store_id: str) -> str:
        return normalize_store_id(store_id)
