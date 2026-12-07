import subprocess
import tempfile
import unittest
from pathlib import Path

from src.tools.base import ToolCallResult
from src.tools.git import GitChanges, GitTool, GitToolError
from src.utils.store import resolve_repo_dir


class TestGitToolAndStoreUtils(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.workspace_dir = Path(self.temp_dir.name)
        self.git_tool = GitTool()

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def _init_repo(self, store_id: str = "store-700") -> Path:
        repo_dir = resolve_repo_dir(store_id, self.workspace_dir)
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
        readme = repo_dir / "README.md"
        readme.write_text("# Store\n", encoding="utf-8")
        subprocess.run(["git", "-C", str(repo_dir), "add", "."], check=True, capture_output=True)
        subprocess.run(
            ["git", "-C", str(repo_dir), "commit", "-m", "init"],
            check=True,
            capture_output=True,
        )
        return repo_dir

    def test_resolve_repo_dir(self) -> None:
        resolved = resolve_repo_dir("701", self.workspace_dir)
        self.assertEqual(
            resolved,
            (self.workspace_dir / "store-701" / "repository").resolve(),
        )
        self.assertEqual(
            resolve_repo_dir("store-701", self.workspace_dir),
            resolved,
        )

    def test_git_tool_metadata_and_registered_actions(self) -> None:
        self.assertEqual(self.git_tool.name, "git")
        self.assertEqual(
            set(self.git_tool.available_actions),
            {"status", "diff", "collect_changes", "add", "commit"},
        )

    async def test_collect_changes_and_commit_via_registered_actions(self) -> None:
        repo_dir = self._init_repo()
        (repo_dir / "README.md").write_text("# Store Updated\n", encoding="utf-8")
        (repo_dir / "new.txt").write_text("hello\n", encoding="utf-8")

        changes_res = await self.git_tool(
            action="collect_changes", repo_dir=repo_dir, include_untracked=True
        )
        self.assertIsInstance(changes_res, ToolCallResult)
        changes = changes_res.result
        self.assertIsInstance(changes, GitChanges)
        self.assertTrue(any("README.md" in f for f in changes.modified_files))
        self.assertTrue(any("new.txt" in f for f in changes.modified_files))
        self.assertIn("# Store Updated", changes.diff)

        tracked_only = await self.git_tool.collect_changes(
            repo_dir=repo_dir, include_untracked=False
        )
        self.assertEqual(tracked_only.modified_files, ["README.md"])

        commit_res = await self.git_tool(
            action="commit",
            repo_dir=repo_dir,
            message="feat: update readme",
            git_user="webbuilder",
        )
        self.assertTrue(commit_res.result)

        status_after = await self.git_tool.status(repo_dir)
        self.assertEqual(status_after, [])

        second_commit = await self.git_tool.commit(repo_dir, "noop")
        self.assertFalse(second_commit)

    async def test_unknown_action_raises(self) -> None:
        repo_dir = self._init_repo()
        with self.assertRaises(GitToolError):
            await self.git_tool(action="push", repo_dir=repo_dir)

    async def test_missing_repo_dir_returns_empty_changes(self) -> None:
        missing = self.workspace_dir / "store-missing" / "repository"
        changes = await self.git_tool.collect_changes(missing)
        self.assertEqual(changes, GitChanges(modified_files=[], diff=""))
