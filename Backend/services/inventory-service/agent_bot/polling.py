from __future__ import annotations

import asyncio
import logging

from agent.models import PlatformAgentSettings
from agent_bot.client import TelegramClient
from agent_bot.handlers import AgentHandler
from core.database import SessionLocal

logger = logging.getLogger("agent_bot.polling")

_task: asyncio.Task | None = None
_seen: set[int] = set()
_SEEN_MAX = 4000


def _remember(update_id: int) -> bool:
    if update_id in _seen:
        return False
    _seen.add(update_id)
    if len(_seen) > _SEEN_MAX:
        for i, k in enumerate(list(_seen)):
            if i >= _SEEN_MAX // 2:
                break
            _seen.discard(k)
    return True


def _process_once() -> None:
    db = SessionLocal()
    client: TelegramClient | None = None
    try:
        row = db.get(PlatformAgentSettings, 1)
        if not row or not row.agent_bot_active:
            return
        token = (row.agent_bot_token or "").strip()
        if not token:
            return
        client = TelegramClient(token)
        offset = int(row.polling_offset) if row.polling_offset is not None else None
        updates = client.get_updates(offset=offset, timeout=12)
        if not updates:
            return
        max_id = max(int(u.get("update_id") or 0) for u in updates)
        row.polling_offset = max_id + 1
        db.commit()
        handler = AgentHandler(db, client, row)
        for upd in updates:
            uid = int(upd.get("update_id") or 0)
            if uid and not _remember(uid):
                continue
            try:
                handler.handle_update(upd)
            except Exception as exc:
                logger.warning("agent handle fail update=%s: %s", uid, exc)
                try:
                    db.rollback()
                except Exception:
                    pass
    except Exception as exc:
        logger.warning("agent polling: %s", exc)
        try:
            db.rollback()
        except Exception:
            pass
    finally:
        if client:
            client.close()
        db.close()


async def _polling_loop() -> None:
    await asyncio.sleep(1.5)
    logger.info("Agent bot polling ishga tushdi")
    while True:
        try:
            await asyncio.to_thread(_process_once)
        except Exception as exc:
            logger.warning("agent loop: %s", exc)
        await asyncio.sleep(0.05)


def start_agent_polling() -> None:
    global _task
    enabled = os_env_polling()
    if not enabled:
        logger.info("AGENT_BOT_POLLING o‘chiq")
        return
    if _task is None:
        _task = asyncio.create_task(_polling_loop())


def os_env_polling() -> bool:
    import os

    raw = (os.getenv("AGENT_BOT_POLLING") or os.getenv("TELEGRAM_POLLING") or "1").strip().lower()
    return raw not in ("0", "false", "no", "off")
