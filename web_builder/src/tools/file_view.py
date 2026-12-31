import json
from collections.abc import Callable

from src.tools.base import FileRange


def split_lines(text: str) -> list[str]:
    """Splits only at newlines, so that line numbers match those of editors and grep."""
    lines = [f"{line}\n" for line in text.split("\n")]
    lines[-1] = lines[-1][:-1]
    return lines if lines[-1] else lines[:-1]


def json_size(text: str) -> int:
    return len(json.dumps(text, ensure_ascii=False)) - 2


def share_budget(sizes: list[int], budget: int) -> list[int]:
    """Gives every item an equal share, and passes on what the small ones leave unused."""
    shares = [0] * len(sizes)
    remaining = budget
    by_size = sorted(range(len(sizes)), key=lambda index: sizes[index])
    for position, index in enumerate(by_size):
        shares[index] = min(sizes[index], remaining // (len(sizes) - position))
        remaining -= shares[index]
    return shares


class FileView:
    """The part of a file that fits the size limit, ending at the end of a line."""

    def __init__(
        self,
        path: str,
        text: str,
        max_size: int,
        start_line: int | None = None,
        end_line: int | None = None,
        measure: Callable[[str], int] = len,
    ) -> None:
        lines = split_lines(text)
        total = len(lines)
        first = start_line or 1
        if first > max(total, 1):
            raise ValueError(f"{path} has only {total} lines.")
        requested_last = min(end_line or total, total)

        shown: list[str] = []
        size = 0
        for line in lines[first - 1 : requested_last]:
            size += measure(line)
            if size > max_size:
                break
            shown.append(line)
        last = first - 1 + len(shown)

        self.content: str = "".join(shown)
        self.range: FileRange = FileRange(path=path, first=first, last=last, total=total)
        self.note: str | None = None
        if last < requested_last:
            self.note = self._describe_cut(
                first, last, total, is_line_too_long=measure(lines[last]) > max_size
            )
        elif first > 1 or last < total:
            self.note = f"[Lines {first}-{last} of {total}.]"

    @staticmethod
    def _describe_cut(
        first: int, last: int, total: int, is_line_too_long: bool
    ) -> str:
        if is_line_too_long:
            return (
                f"[Stopped before line {last + 1} of {total}, which is too long to show. "
                "Use search_content or execute_python to look into it.]"
            )
        shown = f"Showing lines {first}-{last} of {total}." if last >= first else "Not shown."
        return f"[{shown} Continue with read_file and start_line={last + 1}.]"
