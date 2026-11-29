from __future__ import annotations

from typing import Any

import httpx
from fastapi import HTTPException


class TelegramClient:
    def __init__(self, token: str) -> None:
        self.token = (token or "").strip()
        if not self.token:
            raise HTTPException(status_code=400, detail="Telegram token bo‘sh")
        self.base = f"https://api.telegram.org/bot{self.token}"
        self.file_base = f"https://api.telegram.org/file/bot{self.token}"
        self._http = httpx.Client(timeout=12.0, limits=httpx.Limits(max_keepalive_connections=4))

    def close(self) -> None:
        try:
            self._http.close()
        except Exception:
            pass

    def _call(self, method: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
        try:
            resp = self._http.post(f"{self.base}/{method}", json=payload or {})
            body = resp.json()
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Telegram xatosi: {exc}") from exc
        if not body.get("ok"):
            raise HTTPException(
                status_code=400,
                detail=str(body.get("description") or "Telegram so‘rovi muvaffaqiyatsiz"),
            )
        return body

    def get_me(self) -> dict[str, Any]:
        return self._call("getMe").get("result") or {}

    def send_message(
        self,
        chat_id: str | int,
        text: str,
        *,
        reply_markup: dict | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "chat_id": chat_id,
            "text": (text or "")[:4000],
            "disable_web_page_preview": True,
        }
        if reply_markup:
            payload["reply_markup"] = reply_markup
        return self._call("sendMessage", payload).get("result") or {}

    def answer_callback_query(self, callback_query_id: str, *, text: str | None = None) -> None:
        payload: dict[str, Any] = {"callback_query_id": callback_query_id}
        if text:
            payload["text"] = text[:200]
        try:
            self._call("answerCallbackQuery", payload)
        except Exception:
            pass

    def get_updates(self, *, offset: int | None = None, timeout: int = 12) -> list[dict]:
        payload: dict[str, Any] = {
            "timeout": timeout,
            "allowed_updates": ["message", "callback_query"],
        }
        if offset is not None:
            payload["offset"] = offset
        try:
            resp = self._http.post(
                f"{self.base}/getUpdates",
                json=payload,
                timeout=max(timeout + 8, 12),
            )
            body = resp.json()
        except Exception:
            return []
        if not body.get("ok"):
            return []
        return list(body.get("result") or [])

    def get_file(self, file_id: str) -> dict[str, Any]:
        return self._call("getFile", {"file_id": file_id}).get("result") or {}

    def download_file(self, file_path: str) -> bytes:
        url = f"{self.file_base}/{file_path.lstrip('/')}"
        resp = self._http.get(url, timeout=60.0)
        resp.raise_for_status()
        return resp.content
