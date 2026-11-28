from typing import Annotated, Any
from pydantic import Field

from src.tools.base import ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Search for files or directories by name/glob pattern within the store working directory "
        "using 'find' (bound to store_id and optional cwd). Supports path (default '.'), "
        "entry_type ('f' for files, 'd' for directories, or None for both), max_depth, "
        "exclude_dirs, case_insensitive, and max_results (default 100). All paths are strictly "
        "bound to the working directory."
    ),
    "params": {
        "pattern": "Filename or glob pattern to match (e.g. '*.tsx', 'package.json').",
        "store_id": "Store identifier used to isolate and bind execution.",
        "path": "Relative directory path to search within (defaults to '.').",
        "entry_type": "Filter by 'f' (files) or 'd' (directories), or None for both.",
        "max_depth": "Optional maximum directory depth to search.",
        "exclude_dirs": "Directory names to prune from search (e.g. ['node_modules', '.git']).",
        "max_results": "Maximum number of matching paths to return.",
        "case_insensitive": "Set True for case-insensitive pattern matching (-iname).",
        "cwd": "Optional working directory relative to the store workspace.",
    },
}


class SearchFilesTool(CommandTool):
    name: ToolName = ToolName.SEARCH_FILES
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        pattern: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["pattern"]),
        ],
        store_id: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["store_id"]),
        ],
        path: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["path"]),
        ] = ".",
        entry_type: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["entry_type"]),
        ] = None,
        max_depth: Annotated[
            int | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["max_depth"]),
        ] = None,
        exclude_dirs: Annotated[
            list[str] | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["exclude_dirs"]),
        ] = None,
        max_results: Annotated[
            int,
            Field(description=TOOL_DESCRIPTIONS["params"]["max_results"]),
        ] = 100,
        case_insensitive: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["case_insensitive"]),
        ] = False,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        if not pattern.strip():
            raise ValueError("pattern must not be empty.")
        if entry_type not in (None, "f", "d"):
            raise ValueError("entry_type must be 'f', 'd', or None.")
        if max_depth is not None and max_depth < 1:
            raise ValueError("max_depth must be >= 1.")
        if max_results < 1:
            raise ValueError("max_results must be >= 1.")

        safe_path = self.validate_relative_path(path, allow_dot=True)

        command: list[str] = ["find", safe_path]
        if max_depth is not None:
            command.extend(["-maxdepth", str(max_depth)])

        cleaned_excludes = [d.strip() for d in (exclude_dirs or []) if d.strip()]
        if cleaned_excludes:
            command.append("(")
            for idx, dirname in enumerate(cleaned_excludes):
                if idx > 0:
                    command.append("-o")
                command.extend(["-name", dirname])
            command.extend([")", "-prune", "-o"])

        if entry_type is not None:
            command.extend(["-type", entry_type])

        name_flag = "-iname" if case_insensitive else "-name"
        command.extend([name_flag, pattern, "-print"])

        result = await self.execute_checked(command, store_id=store_id, cwd=cwd)
        lines = [line for line in result.stdout.splitlines() if line.strip()]
        if not lines:
            return ToolCallResult(result="No matching files found.")
        return ToolCallResult(result="\n".join(lines[:max_results]))
