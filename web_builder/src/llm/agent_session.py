from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field

from langchain_core.messages import BaseMessage


@dataclass
class AgentSession:
    """
    Conversation of one stage. The loop adds every response and tool result to `messages`
    as it arrives, so an interrupted stage can continue where it stopped.
    """

    session_id: str
    messages: list[BaseMessage] = field(default_factory=list)
    input_tokens: int = 0
    cached_tokens: int = 0
    output_tokens: int = 0


_CURRENT_AGENT_SESSION: ContextVar[AgentSession | None] = ContextVar(
    "current_agent_session", default=None
)


def get_current_agent_session() -> AgentSession | None:
    return _CURRENT_AGENT_SESSION.get()


@contextmanager
def agent_session_context(session: AgentSession) -> Iterator[AgentSession]:
    token = _CURRENT_AGENT_SESSION.set(session)
    try:
        yield session
    finally:
        _CURRENT_AGENT_SESSION.reset(token)
