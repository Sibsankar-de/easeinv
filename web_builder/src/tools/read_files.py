from typing import Annotated, Any
from pydantic import Field

from src.services.command_execution import CommandExecutionError
from src.tools.base import MAX_TOOL_RESULT_CHARS, FileRange, ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName
from src.tools.file_view import FileView, json_size, share_budget
from src.tools.read_file import build_read_file_command

_ENTRY_OVERHEAD = 250

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Read the contents of multiple files in a single call inside the store working "
        "directory (bound to store_id and optional cwd). Returns a list of entries, each "
        "containing the relative file path (directory + filename) and its content. The files share "
        "one size limit; a long one is cut, with a note that tells where to continue."
    ),
    "params": {
        "paths": "List of relative file paths (directory + filename) to read.",
        "cwd": "Optional working directory relative to the store repository.",
    },
}


class ReadFilesTool(CommandTool):
    name: ToolName = ToolName.READ_FILES
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        paths: Annotated[
            list[str],
            Field(description=TOOL_DESCRIPTIONS["params"]["paths"]),
        ],
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        if not paths:
            raise ValueError("paths must not be empty.")

        texts: dict[str, str] = {}
        errors: dict[str, str] = {}
        for raw_path in paths:
            safe_path = self.validate_relative_path(raw_path, allow_dot=False)
            try:
                result = await self.execute_checked(
                    build_read_file_command(safe_path), cwd=cwd
                )
                texts[safe_path] = result.stdout
            except CommandExecutionError as error:
                errors[safe_path] = str(error)

        overhead = sum(_ENTRY_OVERHEAD + len(path) for path in [*texts, *errors])
        shares = share_budget(
            [json_size(text) for text in texts.values()],
            max(0, MAX_TOOL_RESULT_CHARS - overhead),
        )
        entries: list[dict[str, str]] = []
        ranges: list[FileRange] = []
        for (path, text), share in zip(texts.items(), shares, strict=True):
            view = FileView(
                self.resolve_repository_path(path, cwd), text, share, measure=json_size
            )
            entry = {"path": path, "content": view.content}
            if view.note is not None:
                entry["note"] = view.note
            entries.append(entry)
            ranges.append(view.range)
        entries.extend(
            {"path": path, "content": "", "error": error}
            for path, error in errors.items()
        )
        return ToolCallResult(result=entries, file_ranges=ranges)
