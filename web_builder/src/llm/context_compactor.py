from langchain_core.messages import BaseMessage, ToolMessage

from src.tools.enums import ToolName

_COMPACT_ABOVE_CHARS = 80_000
_KEEP_RECENT_CHARS = 30_000
_MIN_CLEARED_CHARS = 500
_CLEARED_NOTICE = "[Old result removed to save space. Call the tool again if you need it.]"
_PROTECTED_TOOLS = frozenset({"ask_questions", ToolName.GET_STORE_DETAILS.value})


def compact_tool_results(messages: list[BaseMessage]) -> bool:
    """
    Clears old tool results in place once they grow too large, and tells whether it did.
    It clears many at once, since every change to old messages invalidates the prompt cache.
    """
    results = [
        (index, message)
        for index, message in enumerate(messages)
        if isinstance(message, ToolMessage) and message.name not in _PROTECTED_TOOLS
    ]
    if sum(len(message.content) for _, message in results) <= _COMPACT_ABOVE_CHARS:
        return False

    kept_chars = 0
    for position, (index, message) in enumerate(reversed(results)):
        kept_chars += len(message.content)
        is_latest = position == 0
        if is_latest or kept_chars <= _KEEP_RECENT_CHARS:
            continue
        if len(message.content) > _MIN_CLEARED_CHARS:
            messages[index] = message.model_copy(
                update={
                    "content": _CLEARED_NOTICE,
                    # The files stay known, but none of their lines are visible anymore.
                    "artifact": [
                        {**item, "first": 1, "last": 0} for item in message.artifact or []
                    ],
                }
            )
    return True
