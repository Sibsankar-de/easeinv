from pathlib import Path

_PROMPT_DIR = Path(__file__).parent


class PromptLoader:
    @staticmethod
    def load(filename: str) -> str:
        path = _PROMPT_DIR / filename
        if not path.exists():
            raise FileNotFoundError(f"Prompt file not found: {path}")
        return path.read_text(encoding="utf-8")
