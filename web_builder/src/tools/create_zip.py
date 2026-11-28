import asyncio
from pathlib import Path
from typing import Annotated, Any
import zipfile
from pydantic import Field

from src.tools.base import BaseTool, ToolCallResult
from src.tools.enums import ToolName

TOOL_DESCRIPTIONS: dict[str, Any] = {
    "description": (
        "Compress a directory into a zip archive. Accepts source_dir and output_zip paths, "
        "creates parent directories if needed, and returns the resolved output archive path."
    ),
    "params": {
        "source_dir": "Path to the source directory to compress.",
        "output_zip": "Destination file path for the generated zip archive.",
    },
}


class CreateZipTool(BaseTool):
    name: ToolName = ToolName.CREATE_ZIP
    description: str = TOOL_DESCRIPTIONS["description"]

    async def __call__(
        self,
        source_dir: Annotated[
            str | Path, Field(description=TOOL_DESCRIPTIONS["params"]["source_dir"])
        ],
        output_zip: Annotated[
            str | Path, Field(description=TOOL_DESCRIPTIONS["params"]["output_zip"])
        ],
    ) -> ToolCallResult:
        source_path = Path(source_dir).resolve()
        if not source_path.is_dir():
            raise FileNotFoundError(f"Source directory does not exist: {source_path}")

        output_path = Path(output_zip).resolve()
        output_path.parent.mkdir(parents=True, exist_ok=True)

        def _zip() -> None:
            with zipfile.ZipFile(output_path, "w", zipfile.ZIP_DEFLATED) as archive:
                for item in source_path.rglob("*"):
                    arcname = item.relative_to(source_path)
                    archive.write(item, arcname)

        await asyncio.to_thread(_zip)
        return ToolCallResult(result=str(output_path))
