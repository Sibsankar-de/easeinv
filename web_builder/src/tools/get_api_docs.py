import re
from typing import Annotated, Any

from pydantic import Field

from src.prompt.loader import PromptLoader
from src.tools.base import BaseTool, ToolCallResult
from src.tools.enums import ToolName

_COMMON_SECTIONS = ("overview", "errors")
_SECTION_HEADING = re.compile(r"^## Section: (\w+)$", re.MULTILINE)


def _load_sections() -> dict[str, str]:
    parts = _SECTION_HEADING.split(PromptLoader.load("api-docs.md"))
    return {
        name: f"## Section: {name}\n{body.strip()}"
        for name, body in zip(parts[1::2], parts[2::2], strict=True)
    }


_SECTIONS: dict[str, str] = _load_sections()
_TOPICS: list[str] = [name for name in _SECTIONS if name not in _COMMON_SECTIONS]

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Read the Easeinv external storefront API usage documentation (/api/v1/*). Always "
        "returns the common rules (authentication, envelopes, BFF security, errors), plus the "
        "endpoints of the requested sections. Request every section you need in one call, and "
        f"only those. Sections: {', '.join(_TOPICS)}."
    ),
    "params": {"sections": f"Sections to read, from: {', '.join(_TOPICS)}."},
}


class GetApiDocsTool(BaseTool):
    name: ToolName = ToolName.GET_API_DOCS
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        sections: Annotated[
            list[str],
            Field(description=TOOL_DESCRIPTIONS["params"]["sections"]),
        ],
    ) -> ToolCallResult:
        unknown = [name for name in sections if name not in _SECTIONS]
        if unknown:
            raise ValueError(
                f"Unknown sections: {', '.join(unknown)}. Available: {', '.join(_TOPICS)}."
            )
        names = dict.fromkeys(["overview", *sections, "errors"])
        return ToolCallResult(result="\n\n".join(_SECTIONS[name] for name in names))
