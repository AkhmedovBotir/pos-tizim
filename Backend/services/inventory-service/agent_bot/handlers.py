from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from agent.draft_service import AgentDraftService
from agent.models import PlatformAgentSettings
from agent_bot.catalog_search import search_product
from agent_bot.client import TelegramClient
from agent_bot.ovozai import transcribe_audio
from agent_bot.parse_uz import KIRIM_SPEAK_TEMPLATE, parse_kirim_line
from agent_bot.sessions import AgentSession, clear_session, get_session, reset_to_menu
from agent_bot.tenant_client import lookup_store_by_code


def _kb(rows: list[list[dict]]) -> dict:
    return {"keyboard": rows, "resize_keyboard": True}


def _inline(rows: list[list[dict]]) -> dict:
    return {"inline_keyboard": rows}


def _ask_line_prompt(n: int, *, voice: bool) -> str:
    mode = "Ovozli xabar yoki matn" if voice else "Matn"
    return (
        f"{n}-mahsulot — {mode}.\n\n"
        f"{KIRIM_SPEAK_TEMPLATE}"
    )


class AgentHandler:
    def __init__(self, db: Session, client: TelegramClient, settings_row: PlatformAgentSettings) -> None:
        self.db = db
        self.client = client
        self.settings = settings_row

    def handle_update(self, upd: dict[str, Any]) -> None:
        if cq := upd.get("callback_query"):
            self._handle_callback(cq)
            return
        msg = upd.get("message") or upd.get("edited_message")
        if not msg:
            return
        chat = msg.get("chat") or {}
        chat_id = str(chat.get("id") or "")
        if not chat_id:
            return
        sess = get_session(chat_id)
        text = str(msg.get("text") or "").strip()
        if text.startswith("/start"):
            clear_session(chat_id)
            get_session(chat_id)
            self._reply(
                chat_id,
                "Assalomu alaykum!\nAgent botga xush kelibsiz.\n\nDo‘kon ID ni yuboring (masalan: A3K9P2).",
            )
            return
        if text.startswith("/cancel") or text.lower() in ("bekor", "cancel"):
            clear_session(chat_id)
            self._reply(chat_id, "Bekor qilindi. /start bosing.")
            return

        voice = msg.get("voice") or msg.get("audio")
        if voice and sess.input_mode == "voice" and sess.step == "ask_line":
            transcript = self._transcribe_voice(voice)
            if not transcript:
                self._reply(chat_id, "Ovozni o‘qib bo‘lmadi. Qayta yuboring yoki matn yozing.")
                return
            sess.transcripts.append(transcript)
            self._reply(chat_id, f"📝 {transcript}")
            self._handle_text(sess, transcript, msg)
            return

        if voice and sess.step != "ask_line":
            self._reply(chat_id, "Avval «Ovozli» rejimini tanlang.")
            return

        if text:
            self._handle_text(sess, text, msg)

    def _handle_callback(self, cq: dict) -> None:
        data = str(cq.get("data") or "")
        msg = cq.get("message") or {}
        chat = msg.get("chat") or {}
        chat_id = str(chat.get("id") or "")
        cq_id = str(cq.get("id") or "")
        if cq_id:
            self.client.answer_callback_query(cq_id)
        if not chat_id:
            return
        sess = get_session(chat_id)
        if data == "flow:kirim":
            sess.step = "choose_mode"
            self._reply(
                chat_id,
                "Kirim — bitta xabarda: nom + miqdor + kirim narxi.\n"
                "(Sotish narxi ombor panelida qo‘yiladi.)\n\nQanday yuborasiz?",
                reply_markup=_inline(
                    [
                        [
                            {"text": "🎤 Ovozli", "callback_data": "mode:voice"},
                            {"text": "✍️ Matn", "callback_data": "mode:text"},
                        ]
                    ]
                ),
            )
            return
        if data == "flow:chiqim":
            self._reply(chat_id, "Chiqim tez orada qo‘shiladi. Hozircha Kirimdan foydalaning.")
            return
        if data.startswith("mode:"):
            mode = data.split(":", 1)[1]
            if mode not in ("voice", "text"):
                return
            sess.input_mode = mode
            sess.step = "ask_line"
            sess.current = {}
            self._reply(
                chat_id,
                _ask_line_prompt(1, voice=(mode == "voice")),
            )
            return
        if data == "more:yes":
            sess.step = "ask_line"
            sess.current = {}
            self._reply(
                chat_id,
                _ask_line_prompt(len(sess.lines) + 1, voice=(sess.input_mode == "voice")),
            )
            return
        if data == "more:done":
            self._finish_draft(sess, cq.get("from") or {})
            return

    def _handle_text(self, sess: AgentSession, text: str, msg: dict) -> None:
        chat_id = sess.chat_id
        if sess.step == "await_store":
            store = lookup_store_by_code(text)
            if not store:
                self._reply(chat_id, "Do‘kon topilmadi. Store ID ni tekshirib qayta yuboring.")
                return
            sess.tenant_id = int(store["id"])
            sess.store_code = str(store.get("store_code") or text).upper()
            sess.store_name = str(store.get("name") or "Do‘kon")
            sess.branch_id = 0
            sess.step = "choose_flow"
            self._reply(
                chat_id,
                f"✅ {sess.store_name}\nID: {sess.store_code}\n\nNima qilamiz?",
                reply_markup=_inline(
                    [
                        [
                            {"text": "📥 Kirim", "callback_data": "flow:kirim"},
                            {"text": "📤 Chiqim", "callback_data": "flow:chiqim"},
                        ]
                    ]
                ),
            )
            return

        if sess.step == "choose_flow":
            low = text.lower()
            if "kirim" in low:
                sess.step = "choose_mode"
                self._reply(
                    chat_id,
                    "Kirim — bitta xabarda: nom + miqdor + narx.\nQanday yuborasiz?",
                    reply_markup=_inline(
                        [
                            [
                                {"text": "🎤 Ovozli", "callback_data": "mode:voice"},
                                {"text": "✍️ Matn", "callback_data": "mode:text"},
                            ]
                        ]
                    ),
                )
            elif "chiqim" in low:
                self._reply(chat_id, "Chiqim tez orada qo‘shiladi.")
            else:
                self._reply(chat_id, "Kirim yoki Chiqim tugmasini bosing.")
            return

        if sess.step == "choose_mode":
            low = text.lower()
            if "ovoz" in low:
                sess.input_mode = "voice"
            elif "matn" in low or "text" in low:
                sess.input_mode = "text"
            else:
                self._reply(chat_id, "Ovozli yoki Matn tugmasini tanlang.")
                return
            sess.step = "ask_line"
            sess.current = {}
            self._reply(
                chat_id,
                _ask_line_prompt(1, voice=(sess.input_mode == "voice")),
            )
            return

        if sess.step == "ask_line":
            self._accept_line(sess, text)
            return

        if sess.step == "ask_more":
            low = text.lower()
            if any(x in low for x in ("yana", "ha", "yes", "+")):
                sess.step = "ask_line"
                self._reply(
                    chat_id,
                    _ask_line_prompt(len(sess.lines) + 1, voice=(sess.input_mode == "voice")),
                )
            elif any(x in low for x in ("tuga", "yakun", "done", "ok")):
                self._finish_draft(sess, msg.get("from") or {})
            else:
                self._reply(chat_id, "«Yana» yoki «Yakunlash» ni tanlang.")

    def _accept_line(self, sess: AgentSession, text: str) -> None:
        chat_id = sess.chat_id
        parsed = parse_kirim_line(text)
        if not parsed.ok or parsed.qty is None:
            self._reply(chat_id, parsed.detail or KIRIM_SPEAK_TEMPLATE)
            return

        product = search_product(
            parsed.product_name,
            db=self.db,
            tenant_id=sess.tenant_id,
            branch_id=int(sess.branch_id or 0),
        )
        if product:
            line = {
                "product_id": int(product.get("id")),
                "product_name": str(product.get("name") or parsed.product_name)[:255],
                "product_barcode": product.get("barcode") or product.get("product_barcode"),
                "qty": str(parsed.qty),
                "buy_price": str(parsed.buy_price) if parsed.buy_price and parsed.buy_price > 0 else None,
                "sell_price": None,
            }
            found_note = f"Topildi: {line['product_name']}"
        else:
            name = parsed.product_name
            line = {
                "product_id": None,
                "product_name": name[:255],
                "product_barcode": name if name.isdigit() else None,
                "qty": str(parsed.qty),
                "buy_price": str(parsed.buy_price) if parsed.buy_price and parsed.buy_price > 0 else None,
                "sell_price": None,
            }
            found_note = "Katalogda yo‘q — nom saqlandi (omborda bog‘lanadi)"

        sess.lines.append(line)
        sess.current = {}
        sess.step = "ask_more"
        n = len(sess.lines)
        price_txt = (
            f"{parsed.buy_price} so‘m"
            if parsed.buy_price and parsed.buy_price > 0
            else "0 (omborda)"
        )
        self._reply(
            chat_id,
            f"✅ {n}-mahsulot qo‘shildi\n"
            f"{found_note}\n"
            f"Miqdor: {parsed.qty}\n"
            f"Kirim narxi: {price_txt}\n\n"
            "Yana mahsulot bormi?",
            reply_markup=_inline(
                [
                    [
                        {"text": "➕ Yana", "callback_data": "more:yes"},
                        {"text": "✅ Yakunlash", "callback_data": "more:done"},
                    ]
                ]
            ),
        )

    def _finish_draft(self, sess: AgentSession, from_user: dict) -> None:
        chat_id = sess.chat_id
        if not sess.tenant_id or not sess.lines:
            self._reply(chat_id, "Mahsulot yo‘q. /start dan qayta boshlang.")
            return
        username = from_user.get("username")
        user_id = from_user.get("id")
        line_count = len(sess.lines)
        store_name = sess.store_name or sess.store_code
        draft = AgentDraftService(self.db).create_from_bot(
            tenant_id=int(sess.tenant_id),
            branch_id=int(sess.branch_id or 0),
            input_mode=sess.input_mode or "text",
            telegram_user_id=str(user_id) if user_id else None,
            telegram_chat_id=chat_id,
            telegram_username=str(username) if username else None,
            note=f"Agent bot · {sess.store_code}",
            raw_transcript="\n".join(sess.transcripts) if sess.transcripts else None,
            lines=list(sess.lines),
        )
        reset_to_menu(sess)
        self._reply(
            chat_id,
            f"✅ Kirim yuborildi!\nDraft #{draft.id}\nDo‘kon: {store_name}\n"
            f"Qatorlar: {line_count}\n\n"
            "Ombor panelida «Bot kirimlari» dan qabul qilinadi.\n"
            "Yana kirim uchun tugmani bosing.",
            reply_markup=_inline(
                [
                    [
                        {"text": "📥 Kirim", "callback_data": "flow:kirim"},
                        {"text": "📤 Chiqim", "callback_data": "flow:chiqim"},
                    ]
                ]
            ),
        )

    def _transcribe_voice(self, voice: dict) -> str | None:
        api_key = (self.settings.ovozai_api_key or "").strip()
        if not api_key:
            return None
        file_id = voice.get("file_id")
        if not file_id:
            return None
        try:
            meta = self.client.get_file(str(file_id))
            path = str(meta.get("file_path") or "")
            if not path:
                return None
            raw = self.client.download_file(path)
            fname = path.rsplit("/", 1)[-1] or "voice.ogg"
            ctype = "audio/ogg"
            if fname.endswith(".mp3"):
                ctype = "audio/mpeg"
            elif fname.endswith(".wav"):
                ctype = "audio/wav"
            return transcribe_audio(api_key, content=raw, filename=fname, content_type=ctype)
        except Exception:
            return None

    def _reply(self, chat_id: str, text: str, *, reply_markup: dict | None = None) -> None:
        try:
            self.client.send_message(chat_id, text, reply_markup=reply_markup)
        except Exception:
            pass
