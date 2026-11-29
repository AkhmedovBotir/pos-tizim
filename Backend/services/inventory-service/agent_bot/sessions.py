from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class AgentSession:
    chat_id: str
    step: str = "await_store"
    tenant_id: int | None = None
    store_code: str | None = None
    store_name: str | None = None
    branch_id: int = 0
    input_mode: str | None = None  # voice | text
    lines: list[dict[str, Any]] = field(default_factory=list)
    current: dict[str, Any] = field(default_factory=dict)
    transcripts: list[str] = field(default_factory=list)


_sessions: dict[str, AgentSession] = {}


def get_session(chat_id: str | int) -> AgentSession:
    key = str(chat_id)
    sess = _sessions.get(key)
    if not sess:
        sess = AgentSession(chat_id=key)
        _sessions[key] = sess
    return sess


def clear_session(chat_id: str | int) -> None:
    _sessions.pop(str(chat_id), None)


def reset_to_menu(sess: AgentSession) -> None:
    sess.step = "choose_flow"
    sess.input_mode = None
    sess.lines = []
    sess.current = {}
    sess.transcripts = []
