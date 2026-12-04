import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

from src.agent_manager.schemas import StoreContext, VerificationResult
from src.agent_manager.verification_manager import VerificationManager
from src.llm.openrouter import LLMLoopError, OpenRouterLLM
from src.settings import Settings


class TestVerificationManager(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.workspace_dir = Path(self.temp_dir.name)
        self.settings = Settings(
            WORKSPACE_DIR=str(self.workspace_dir),
            OPENROUTER_API_KEY="test-key",
            OPENROUTER_MODEL="test-model",
        )
        self.mock_llm = MagicMock(spec=OpenRouterLLM)
        self.verifier = VerificationManager(
            llm=self.mock_llm,
            tools=None,
            app_settings=self.settings,
        )
        self.context = StoreContext(
            store_id="store-500",
            prompt="Add a hero banner",
            design="Minimalist design",
            changelog="v0.2.0: Added hero banner component.",
            architecture="Next.js App Router",
            agent_guidelines="Strict typing, modular OOP.",
        )

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def _init_git_repo(self) -> Path:
        repo_dir = self.workspace_dir / "store-500" / "repository"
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
        hero = repo_dir / "hero.tsx"
        hero.write_text("export const Hero = () => <div>Old</div>;\n", encoding="utf-8")
        subprocess.run(["git", "-C", str(repo_dir), "add", "."], check=True, capture_output=True)
        subprocess.run(
            ["git", "-C", str(repo_dir), "commit", "-m", "init"],
            check=True,
            capture_output=True,
        )
        hero.write_text("export const Hero = () => <section>New</section>;\n", encoding="utf-8")
        return repo_dir

    async def test_verify_collects_git_diff_and_passes(self) -> None:
        self._init_git_repo()
        expected = VerificationResult(
            passed=True,
            issues=[],
            summary="Modified hero.tsx matches changelog and passes checks.",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=expected)

        result = await self.verifier.verify(
            context=self.context,
            worker_statements=["- Updated `hero.tsx` with new `<section>` banner."],
        )

        self.assertEqual(result, expected)
        self.mock_llm.invoke_loop.assert_awaited_once()
        call_kwargs = self.mock_llm.invoke_loop.call_args.kwargs
        self.assertEqual(call_kwargs["output_schema"], VerificationResult)
        self.assertEqual(call_kwargs["store_id"], "store-500")

        messages = call_kwargs["messages"]
        self.assertIn("v0.2.0: Added hero banner component.", messages[0].content)
        self.assertIn("hero.tsx", messages[1].content)
        self.assertIn("<section>New</section>", messages[1].content)
        self.assertIn("Updated `hero.tsx`", messages[1].content)

    async def test_verify_logs_and_drops_issues_without_raising(self) -> None:
        self._init_git_repo()
        failed = VerificationResult(
            passed=False,
            issues=["Missing alt attribute on hero image."],
            summary="1 issue found in hero.tsx.",
        )
        self.mock_llm.invoke_loop = AsyncMock(return_value=failed)

        with self.assertLogs("src.agent_manager.verification_manager", level="WARNING") as logs:
            result = await self.verifier.verify(
                context=self.context,
                worker_statements=["- Updated `hero.tsx`."],
            )

        self.assertEqual(result, failed)
        self.assertTrue(any("Missing alt attribute" in msg for msg in logs.output))

    async def test_verify_drops_llm_exception_without_raising(self) -> None:
        self._init_git_repo()
        self.mock_llm.invoke_loop = AsyncMock(side_effect=LLMLoopError("timeout"))

        with self.assertLogs("src.agent_manager.verification_manager", level="WARNING") as logs:
            result = await self.verifier.verify(context=self.context)

        self.assertIsNone(result)
        self.assertTrue(any("dropping verification error" in msg for msg in logs.output))

    async def test_verify_handles_missing_git_repo_gracefully(self) -> None:
        repo_dir = self.workspace_dir / "store-500" / "repository"
        repo_dir.mkdir(parents=True, exist_ok=True)
        self.mock_llm.invoke_loop = AsyncMock(
            return_value=VerificationResult(passed=True, summary="No diff")
        )

        result = await self.verifier.verify(context=self.context)
        self.assertIsNotNone(result)
        messages = self.mock_llm.invoke_loop.call_args.kwargs["messages"]
        self.assertIn("No git diff available.", messages[1].content)
