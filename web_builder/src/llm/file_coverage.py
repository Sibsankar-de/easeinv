from collections.abc import Iterable, Sequence
from pathlib import PurePosixPath
from typing import Any

from langchain_core.messages import BaseMessage, ToolMessage

from src.tools.base import FileRange
from src.tools.command_base import CommandTool
from src.tools.enums import ToolName


def find_unsafe_overwrite(
    tool_name: str, args: dict[str, Any], messages: Sequence[BaseMessage]
) -> str | None:
    """Refuses to replace a whole file of which the conversation shows only a part."""
    is_overwrite = (
        tool_name == ToolName.UPDATE_FILE and args.get("content") is not None
    ) or (tool_name == ToolName.CREATE_FILE_OR_FOLDER and bool(args.get("overwrite")))
    if not is_overwrite:
        return None
    try:
        path = CommandTool.validate_relative_path(
            str(PurePosixPath(args.get("cwd") or ".", str(args.get("path", ""))))
        )
    except ValueError:
        return None

    ranges = [
        item for item in _collect_ranges(messages) if item.path == path
    ]
    if not ranges or _covers_file(ranges):
        return None
    return (
        f"Error: You can see only a part of {path} ({ranges[-1].total} lines), so replacing the "
        "whole file would lose the rest. Edit it with update_file and old_text/new_text, or "
        "read the missing lines first."
    )


def _collect_ranges(messages: Sequence[BaseMessage]) -> Iterable[FileRange]:
    for message in messages:
        if isinstance(message, ToolMessage):
            for item in message.artifact or []:
                yield FileRange.model_validate(item)


def _covers_file(ranges: Sequence[FileRange]) -> bool:
    next_line = 1
    for item in sorted(ranges, key=lambda item: item.first):
        if item.first > next_line:
            break
        next_line = max(next_line, item.last + 1)
    return next_line > ranges[-1].total
