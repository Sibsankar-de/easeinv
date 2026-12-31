import subprocess
import sys
import unittest


class TestImports(unittest.TestCase):
    def test_entry_modules_load_in_a_fresh_process(self) -> None:
        """The other tests share one process, whose import order hides circular imports."""
        for module in ("src.app", "src.llm.openrouter", "src.tools"):
            with self.subTest(module=module):
                result = subprocess.run(
                    [sys.executable, "-c", f"import {module}"],
                    capture_output=True,
                    text=True,
                )
                self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
