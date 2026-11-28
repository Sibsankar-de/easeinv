from typing import Annotated, Any
from pydantic import Field

from src.tools.base import ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Inspect the directory structure inside the store working directory using the 'tree' "
        "command (bound to store_id and optional cwd). Supports path (default '.'), max_depth "
        "(default 3), show_hidden (default False), dirs_only (default False, shows only folders), "
        "and exclude_patterns (e.g. ['node_modules', '.git', 'dist', '.next']). "
        "IMPORTANT: Always scope calls with max_depth, dirs_only, narrower path, and "
        "exclude_patterns, and keep show_hidden=False unless hidden files are specifically "
        "needed—never print the entire tree with hidden files, as large tree outputs "
        "unnecessarily inflate token size."
    ),
    "params": {
        "store_id": "Store identifier used to isolate and bind execution.",
        "path": "Relative directory path to inspect (defaults to '.').",
        "max_depth": "Maximum directory depth to descend (defaults to 3 to avoid huge output).",
        "show_hidden": "Set True to include hidden files and directories (-a). Keep False by default.",
        "dirs_only": "Set True to list only directories and omit files (-d).",
        "exclude_patterns": "Folder or file patterns to exclude via -I (e.g. ['node_modules', '.git', 'dist']).",
        "cwd": "Optional working directory relative to the store workspace.",
    },
}


class GetDirTreeTool(CommandTool):
    name: ToolName = ToolName.GET_DIR_TREE
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        store_id: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["store_id"]),
        ],
        path: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["path"]),
        ] = ".",
        max_depth: Annotated[
            int | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["max_depth"]),
        ] = 3,
        show_hidden: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["show_hidden"]),
        ] = False,
        dirs_only: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["dirs_only"]),
        ] = False,
        exclude_patterns: Annotated[
            list[str] | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["exclude_patterns"]),
        ] = None,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        safe_path = self.validate_relative_path(path, allow_dot=True)

        if max_depth is not None and max_depth < 1:
            raise ValueError("max_depth must be >= 1.")

        command: list[str] = ["tree", "--dirsfirst"]
        if show_hidden:
            command.append("-a")
        if dirs_only:
            command.append("-d")
        if max_depth is not None:
            command.extend(["-L", str(max_depth)])
        if exclude_patterns:
            cleaned = [p.strip() for p in exclude_patterns if p.strip()]
            if cleaned:
                command.extend(["-I", "|".join(cleaned)])
        command.append(safe_path)

        result = await self.execute_checked(command, store_id=store_id, cwd=cwd)
        return ToolCallResult(result=result.stdout)
