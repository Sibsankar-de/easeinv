import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

from src.agent_manager.result_manager import ResultManager, ResultManagerError
from src.agent_manager.schemas import ResultOutput, StoreContext
from src.llm.openrouter import LLMLoopError, OpenRouterLLM
from src.settings import Settings


class TestResultManager(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.workspace_dir = Path(self.temp_dir.name)
        self.settings = Settings(
            WORKSPACE_DIR=str(self.workspace_dir),
            OPENROUTER_API_KEY="test-key",
            OPENROUTER_MODEL="test-model",
            GIT_USER="webbuilder",
        )
        self.mock_llm = MagicMock(spec=OpenRouterLLM)
        self.result_manager = ResultManager(
            llm=self.mock_llm,
            tools=None,
            app_settings=self.settings,
        )
        self.context = StoreContext(
            store_id="store-600",
            prompt="Add a hero banner",
            design="Minimalist design",
            changelog="# Changelog\n\n- Initial release",
            architecture="# Architecture\n\nNext.js App Router",
            agent_guidelines="Strict typing, modular OOP.",
        )

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def _init_git_repo(self, modify_hero: bool = True) -> Path:
        repo_dir = self.workspace_dir / "store-600" / "repository"
        repo_dir.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "-C", str(repo_dir), "init"], check=True, capture_output=True)
        subprocess.run(
            ["git", "-C", str(repo_dir), "config", "user.email", "test@example.com"],
            check=True,
            capture_output=True,
        )
        subprocess.run(
            ["git", "-C", str(repo_dir), "config", "user.name", "Test User"],
            check=True,
            capture_output=True,
        )
        (repo_dir / "changelog.md").write_text(
            "# Changelog\n\n- Initial release\n", encoding="utf-8"
        )
        (repo_dir / "architecture.md").write_text(
            "# Architecture\n\nNext.js App Router\n", encoding="utf-8"
        )
        hero = repo_dir / "hero.tsx"
        hero.write_text("export const Hero = () => <div>Old</div>;\n", encoding="utf-8")
        subprocess.run(["git", "-C", str(repo_dir), "add", "."], check=True, capture_output=True)
        subprocess.run(
            ["git", "-C", str(repo_dir), "commit", "-m", "init"],
            check=True,
            capture_output=True,
        )
        if modify_hero:
            hero.write_text("export const Hero = () => <section>New</section>;\n", encoding="utf-8")
        return repo_dir

    async def test_finalize_updates_changelog_only_and_commits(self) -> None:
        repo_dir = self._init_git_repo(modify_hero=True)
        expected = ResultOutput(
            changelog="# Changelog\n\n- Added hero banner section\n- Initial release\n",
            architecture=None,
            commit_message="feat: add hero banner section",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=expected)

        result = await self.result_manager.finalize(
            context=self.context,
            worker_statements=["- Updated `hero.tsx` with `<section>` banner."],
        )

        self.assertEqual(result, expected)
        self.assertEqual(
            (repo_dir / "changelog.md").read_text(encoding="utf-8"),
            expected.changelog,
        )
        self.assertEqual(
            (repo_dir / "architecture.md").read_text(encoding="utf-8"),
            "# Architecture\n\nNext.js App Router\n",
        )

        status = subprocess.run(
            ["git", "-C", str(repo_dir), "status", "--porcelain"],
            check=True,
            capture_output=True,
            text=True,
        )
        self.assertEqual(status.stdout.strip(), "")

        log = subprocess.run(
            ["git", "-C", str(repo_dir), "log", "-1", "--pretty=%s"],
            check=True,
            capture_output=True,
            text=True,
        )
        self.assertEqual(log.stdout.strip(), "feat: add hero banner section")

    async def test_finalize_updates_architecture_when_provided(self) -> None:
        repo_dir = self._init_git_repo(modify_hero=True)
        expected = ResultOutput(
            changelog="# Changelog\n\n- Added payment gateway\n",
            architecture="# Architecture\n\nNext.js App Router + Stripe\n",
            commit_message="feat: integrate payment gateway",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=expected)

        await self.result_manager.finalize(
            context=self.context,
            worker_statements=["- Added payment integration"],
        )

        self.assertEqual(
            (repo_dir / "architecture.md").read_text(encoding="utf-8"),
            "# Architecture\n\nNext.js App Router + Stripe\n",
        )
        status = subprocess.run(
            ["git", "-C", str(repo_dir), "status", "--porcelain"],
            check=True,
            capture_output=True,
            text=True,
        )
        self.assertEqual(status.stdout.strip(), "")

    async def test_finalize_handles_no_changes_to_commit(self) -> None:
        self._init_git_repo(modify_hero=False)
        expected = ResultOutput(
            changelog="",
            architecture=None,
            commit_message="chore: no changes",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=expected)

        result = await self.result_manager.finalize(context=self.context)
        self.assertEqual(result, expected)

    async def test_finalize_raises_on_missing_repo_dir(self) -> None:
        with self.assertRaises(ResultManagerError):
            await self.result_manager.finalize(context=self.context)

    async def test_finalize_raises_on_llm_error(self) -> None:
        self._init_git_repo(modify_hero=True)
        self.mock_llm.invoke_loop = AsyncMock(side_effect=LLMLoopError("timeout"))

        with self.assertRaises(ResultManagerError):
            await self.result_manager.finalize(context=self.context)
