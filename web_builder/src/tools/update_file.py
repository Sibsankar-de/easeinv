from typing import Annotated, Any
from pydantic import Field

from src.tools.base import FileRange, ToolCallResult
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName
from src.tools.file_view import split_lines

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Update an existing file inside the store working directory (bound to store_id and "
        "optional cwd). Supports two mutually exclusive modes: targeted replacement via "
        "old_text and new_text (fails if old_text is missing or matches multiple locations "
        "unless replace_all=True), or full overwrite via content. Paths must be relative to "
        "the working directory."
    ),
    "params": {
        "path": "Relative path of the existing file to update.",
        "old_text": "Exact text to find and replace when patching a file.",
        "new_text": "Replacement text for old_text when patching a file.",
        "content": "Full file content for complete overwrite (mutually exclusive with old_text/new_text).",
        "replace_all": "Set True to replace all occurrences of old_text instead of requiring a single match.",
        "cwd": "Optional working directory relative to the store repository.",
    },
}


class UpdateFileTool(CommandTool):
    name: ToolName = ToolName.UPDATE_FILE
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        path: Annotated[
            str,
            Field(description=TOOL_DESCRIPTIONS["params"]["path"]),
        ],
        old_text: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["old_text"]),
        ] = None,
        new_text: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["new_text"]),
        ] = None,
        content: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["content"]),
        ] = None,
        replace_all: Annotated[
            bool,
            Field(description=TOOL_DESCRIPTIONS["params"]["replace_all"]),
        ] = False,
        cwd: Annotated[
            str | None,
            Field(description=TOOL_DESCRIPTIONS["params"]["cwd"]),
        ] = None,
    ) -> ToolCallResult:
        safe_path = self.validate_relative_path(path, allow_dot=False)

        has_patch = old_text is not None or new_text is not None
        has_content = content is not None

        if has_patch and has_content:
            raise ValueError(
                "Provide either (old_text, new_text) or content, not both."
            )
        if not has_patch and not has_content:
            raise ValueError("Provide either (old_text, new_text) or content.")

        if has_content:
            assert content is not None
            script = (
                'if [ ! -f "$1" ]; then echo "File does not exist: $1" >&2; exit 1; fi; '
                'printf "%s" "$2" > "$1"'
            )
            command = ["bash", "-c", script, "_", safe_path, content]
            await self.execute_checked(command, cwd=cwd)
            lines = len(split_lines(content))
            written = FileRange(
                path=self.resolve_repository_path(safe_path, cwd),
                first=1,
                last=lines,
                total=lines,
            )
            return ToolCallResult(result=f"Updated file: {safe_path}", file_ranges=[written])

        if old_text is None or new_text is None or old_text == "":
            raise ValueError(
                "Both non-empty old_text and new_text are required for replacement."
            )

        node_script = (
            'const fs = require("fs");'
            "const [filePath, oldText, newText, replaceAllFlag] = process.argv.slice(1);"
            "if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {"
            '  console.error("File does not exist: " + filePath);'
            "  process.exit(1);"
            "}"
            'const data = fs.readFileSync(filePath, "utf8");'
            "const occurrences = data.split(oldText).length - 1;"
            "if (occurrences === 0) {"
            '  console.error("Target text not found in file: " + filePath);'
            "  process.exit(1);"
            "}"
            'if (replaceAllFlag !== "1" && occurrences > 1) {'
            '  console.error("Target text matches multiple locations; provide more context or set replace_all=true.");'
            "  process.exit(1);"
            "}"
            'const updated = replaceAllFlag === "1" ? data.split(oldText).join(newText) : data.replace(oldText, newText);'
            'fs.writeFileSync(filePath, updated, "utf8");'
        )
        command = [
            "node",
            "-e",
            node_script,
            safe_path,
            old_text,
            new_text,
            "1" if replace_all else "0",
        ]
        await self.execute_checked(command, cwd=cwd)
        return ToolCallResult(result=f"Updated file: {safe_path}")
