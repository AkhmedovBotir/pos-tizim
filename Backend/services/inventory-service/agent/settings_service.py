from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from agent.models import PlatformAgentSettings, utc_now
from agent.schemas import (
    PlatformAgentSettingsOut,
    PlatformAgentSettingsUpdate,
    PlatformAgentVerifyOut,
)


def _mask(value: str | None) -> str | None:
    raw = (value or "").strip()
    if not raw:
        return None
    if len(raw) <= 10:
        return raw[:2] + "…"
    return raw[:8] + "…"


class AgentSettingsService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def ensure(self) -> PlatformAgentSettings:
        row = self.db.get(PlatformAgentSettings, 1)
        if row:
            return row
        row = PlatformAgentSettings(id=1, agent_bot_active=False)
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return row

    def get_out(self) -> PlatformAgentSettingsOut:
        row = self.ensure()
        return PlatformAgentSettingsOut(
            agent_bot_token_set=bool((row.agent_bot_token or "").strip()),
            agent_bot_token_masked=_mask(row.agent_bot_token),
            agent_bot_username=row.agent_bot_username,
            agent_bot_active=bool(row.agent_bot_active),
            ovozai_api_key_set=bool((row.ovozai_api_key or "").strip()),
            ovozai_api_key_masked=_mask(row.ovozai_api_key),
            ovozai_webhook_secret_set=bool((row.ovozai_webhook_secret or "").strip()),
            updated_at=row.updated_at,
        )

    def update(self, payload: PlatformAgentSettingsUpdate) -> PlatformAgentSettingsOut:
        row = self.ensure()
        if payload.clear_agent_bot_token:
            row.agent_bot_token = None
            row.agent_bot_username = None
        elif payload.agent_bot_token is not None:
            token = payload.agent_bot_token.strip()
            row.agent_bot_token = token or None
            if not token:
                row.agent_bot_username = None
        if payload.agent_bot_active is not None:
            row.agent_bot_active = bool(payload.agent_bot_active)
        if payload.clear_ovozai_api_key:
            row.ovozai_api_key = None
        elif payload.ovozai_api_key is not None:
            key = payload.ovozai_api_key.strip()
            row.ovozai_api_key = key or None
        if payload.clear_ovozai_webhook_secret:
            row.ovozai_webhook_secret = None
        elif payload.ovozai_webhook_secret is not None:
            sec = payload.ovozai_webhook_secret.strip()
            row.ovozai_webhook_secret = sec or None
        row.updated_at = utc_now()
        self.db.commit()
        self.db.refresh(row)
        return self.get_out()

    def verify_bot(self) -> PlatformAgentVerifyOut:
        row = self.ensure()
        token = (row.agent_bot_token or "").strip()
        if not token:
            raise HTTPException(status_code=400, detail="Agent bot token kiritilmagan")
        from agent_bot.client import TelegramClient

        client = TelegramClient(token)
        try:
            me = client.get_me()
            username = str(me.get("username") or "") or None
            row.agent_bot_username = username
            row.updated_at = utc_now()
            self.db.commit()
            return PlatformAgentVerifyOut(ok=True, username=username, detail="Bot ulandi")
        except Exception as exc:
            return PlatformAgentVerifyOut(ok=False, detail=str(exc))
        finally:
            client.close()
