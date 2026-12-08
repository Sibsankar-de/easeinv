from pathlib import Path

_PROMPT_DIR = Path(__file__).parent

SKILL_PROMPT_MAP: dict[str, str] = {
    "uiux_designer": "skills/uiux_designer.md",
    "web_developer": "skills/web_developer.md",
}


class PromptLoader:
    @staticmethod
    def load(filename: str) -> str:
        path = _PROMPT_DIR / filename
        if not path.exists():
            raise FileNotFoundError(f"Prompt file not found: {path}")
        return path.read_text(encoding="utf-8")

    @staticmethod
    def load_skill(skill_name: str) -> str:
        filename = SKILL_PROMPT_MAP.get(skill_name)
        if filename is None:
            raise ValueError(
                f"Unknown skill '{skill_name}'. Available skills: {list(SKILL_PROMPT_MAP)}"
            )
        return PromptLoader.load(filename)
