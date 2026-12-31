import json
from typing import Any

from src.tools.enums import READ_ONLY_TOOLS, WRITE_TOOLS

_MAX_IDENTICAL_CALLS = 3
_MAX_REPEATED_STEPS = 3

_ALREADY_READ = (
    "Skipped: you already made this exact call and nothing has changed since. Use the "
    "earlier result."
)
_ALREADY_TRIED = (
    "Skipped: you already made this exact call several times. Try something different, or "
    "finish the task."
)


class ToolCallGuard:
    """Refuses repeated tool calls, whose results would be paid for again in every later step."""

    def __init__(self) -> None:
        self._known_reads: set[str] = set()
        self._call_counts: dict[str, int] = {}
        self._write_counts: dict[str, int] = {}
        self._repeated_steps: int = 0

    @property
    def is_stuck(self) -> bool:
        return self._repeated_steps >= _MAX_REPEATED_STEPS

    def check(self, tool_name: str, args: dict[str, Any]) -> str | None:
        """Returns the reason to skip the call, or None when it may run."""
        key = self._build_key(tool_name, args)
        if key in self._known_reads:
            return _ALREADY_READ
        count = max(self._call_counts.get(key, 0), self._write_counts.get(key, 0))
        if count >= _MAX_IDENTICAL_CALLS:
            return _ALREADY_TRIED
        return None

    def record(self, tool_name: str, args: dict[str, Any], succeeded: bool) -> None:
        key = self._build_key(tool_name, args)
        if tool_name not in READ_ONLY_TOOLS:
            self._known_reads.clear()
        if succeeded and tool_name in WRITE_TOOLS:
            self._call_counts.clear()
            self._write_counts[key] = self._write_counts.get(key, 0) + 1
            return
        self._call_counts[key] = self._call_counts.get(key, 0) + 1
        if succeeded and tool_name in READ_ONLY_TOOLS:
            self._known_reads.add(key)

    def finish_step(self, all_skipped: bool) -> None:
        self._repeated_steps = self._repeated_steps + 1 if all_skipped else 0

    def forget_results(self) -> None:
        self._known_reads.clear()
        self._call_counts.clear()

    @staticmethod
    def _build_key(tool_name: str, args: dict[str, Any]) -> str:
        return f"{tool_name}:{json.dumps(args, sort_keys=True, default=str)}"
