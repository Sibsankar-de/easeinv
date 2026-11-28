from typing import Annotated, Any
from pydantic import Field

from src.services.command_execution import CommandExecutionError
from src.tools.base import ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Search text or regular expression patterns inside files within the store working "
        "directory using 'grep' (bound to store_id and optional cwd). Supports path (default '.'), "
        "is_regex (default False for literal match), case_insensitive, include_glob (e.g. '*.ts'), "
        "exclude_dirs, and max_results (default 100). All paths are strictly bound to the "
        "working directory."
    ),
    "params": {
        "query": "Text or regex pattern to search for inside files.",
        "store_id": "Store identifier used to isolate and bind execution.",
        "path": "Relative file or directory path to search within (defaults to '.').",
        "is_regex": "Set True to treat query as an extended regex (-E); False for literal (-F).",
        "case_insensitive": "Set True for case-insensitive matching (-i).",
        "include_glob": "Optional filename glob filter (e.g. '*.ts', '*.py').",
        "exclude_dirs": "Directory names to skip during search (e.g. ['node_modules', '.git']).",
        "max_results": "Maximum number of matching lines to return.",
        "cwd": "Optional working directory relative to the store workspace.",
    },
}


class SearchContentTool(CommandTool):
    name: ToolName = ToolName.SEARCH_CONTENT
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        query: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["query"]),
        ],
        store_id: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["store_id"]),
        ],
        path: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["path"]),
        ] = ".",
        is_regex: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["is_regex"]),
        ] = False,
        case_insensitive: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["case_insensitive"]),
        ] = False,
        include_glob: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["include_glob"]),
        ] = None,
        exclude_dirs: Annotated[
            list[str] | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["exclude_dirs"]),
        ] = None,
        max_results: Annotated[
            int,
            Field(description=TOOL_DESCRIPTIONS["params"]["max_results"]),
        ] = 100,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        if not query:
            raise ValueError("query must not be empty.")
        if max_results < 1:
            raise ValueError("max_results must be >= 1.")

        safe_path = self.validate_relative_path(path, allow_dot=True)

        command: list[str] = ["grep", "-rn", "-m", str(max_results)]
        command.append("-E" if is_regex else "-F")
        if case_insensitive:
            command.append("-i")
        if include_glob and include_glob.strip():
            command.append(f"--include={include_glob.strip()}")
        for dirname in exclude_dirs or []:
            cleaned = dirname.strip()
            if cleaned:
                command.append(f"--exclude-dir={cleaned}")
        command.extend(["--", query, safe_path])

        result = await self.execute_command(command, store_id=store_id, cwd=cwd)
        if result.exit_code == 1:
            return ToolCallResult(result="No matches found.")
        if result.exit_code != 0:
            error_detail = result.stderr.strip() or result.stdout.strip()
            raise CommandExecutionError(
                error_detail or f"grep failed with exit code {result.exit_code}"
            )

        lines = result.stdout.splitlines()
        return ToolCallResult(result="\n".join(lines[:max_results]))
