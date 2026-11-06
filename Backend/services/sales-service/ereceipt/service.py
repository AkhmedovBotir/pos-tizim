from __future__ import annotations

import copy
import uuid
from typing import Any

from fastapi import HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ereceipt.defaults import (
    DEFAULT_FOOTER_LINES,
    DEFAULT_HEADER_LINES,
    DEFAULT_PRESETS,
    PLACEHOLDER_HELP,
    build_simple_blocks,
    chars_for_paper,
    default_blocks_classic,
)
from ereceipt.deps import StoreActor
from ereceipt.models import EreceiptSendLog, EreceiptSettings, EreceiptTemplate
from ereceipt.render import (
    context_from_sale,
    render_preview,
    sample_context,
    text_stats,
    _sale_items,
)
from ereceipt.schemas import (
    DirectPrintRequest,
    DirectPrintResult,
    EreceiptSettingsOut,
    EreceiptSettingsUpdate,
    PlaceholderOut,
    PresetOut,
    PreviewOut,
    PreviewRequest,
    SendRequest,
    SendResult,
    TemplateCreate,
    TemplateOut,
    TemplateUpdate,
    TextStatsOut,
)
from ereceipt.storage import delete_file, save_logo


class EreceiptService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _store_dict(self, actor: StoreActor) -> dict[str, Any]:
        return {
            "name": actor.tenant_name,
            "phone": actor.tenant_phone,
            "address": actor.tenant_address,
            "city": actor.tenant_city,
            "branch_name": actor.branch_name,
            "cashier": actor.name,
        }

    def _logo_url(self, path: str | None) -> str | None:
        if not path:
            return None
        # Gateway: /sales/ereceipt/media/ereceipt/{tenant}/file.jpg
        return f"/sales/ereceipt/media/{path.replace(chr(92), '/')}"

    def _to_template_out(self, row: EreceiptTemplate) -> TemplateOut:
        return TemplateOut(
            id=row.id,
            tenant_id=row.tenant_id,
            name=row.name,
            is_default=row.is_default,
            paper_width_mm=row.paper_width_mm,
            chars_per_line=row.chars_per_line,
            effective_chars=chars_for_paper(row.paper_width_mm, row.chars_per_line),
            logo_url=self._logo_url(row.logo_path),
            logo_width_percent=row.logo_width_percent,
            blocks=list(row.blocks or []),
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    def ensure_settings(self, tenant_id: int) -> EreceiptSettings:
        row = self.db.scalar(
            select(EreceiptSettings).where(EreceiptSettings.tenant_id == tenant_id)
        )
        changed = False
        if not row:
            row = EreceiptSettings(
                tenant_id=tenant_id,
                header_lines=list(DEFAULT_HEADER_LINES),
                footer_lines=list(DEFAULT_FOOTER_LINES),
            )
            self.db.add(row)
            changed = True
        else:
            headers = list(row.header_lines or [])
            footers = list(row.footer_lines or [])
            # Yangi ustunlar bo‘sh kelganda default matn
            if not headers:
                row.header_lines = list(DEFAULT_HEADER_LINES)
                changed = True
                if not footers:
                    row.footer_lines = list(DEFAULT_FOOTER_LINES)
                    changed = True
            elif row.footer_lines is None:
                row.footer_lines = list(DEFAULT_FOOTER_LINES)
                changed = True
            if getattr(row, "paper_width_mm", None) in (None, 0):
                row.paper_width_mm = 80
                changed = True
            if not row.logo_path:
                tmpl = self.db.scalar(
                    select(EreceiptTemplate).where(
                        EreceiptTemplate.tenant_id == tenant_id,
                        EreceiptTemplate.is_default.is_(True),
                    )
                )
                if tmpl and tmpl.logo_path:
                    row.logo_path = tmpl.logo_path
                    row.logo_width_percent = tmpl.logo_width_percent or 40
                    changed = True

        # Uskunalar integratsiyasi (DeviceSettings) dagi printer qog'oz o'lchami bilan sinxronlash
        try:
            from devices.models import DeviceSettings

            dev = self.db.scalar(
                select(DeviceSettings).where(DeviceSettings.tenant_id == tenant_id)
            )
            if dev and dev.paper_width_mm and getattr(row, "paper_width_mm", None) != dev.paper_width_mm:
                row.paper_width_mm = dev.paper_width_mm
                changed = True
        except Exception:
            pass

        if changed:
            try:
                self.db.commit()
                self.db.refresh(row)
            except IntegrityError:
                self.db.rollback()
                existing = self.db.scalar(
                    select(EreceiptSettings).where(EreceiptSettings.tenant_id == tenant_id)
                )
                if existing:
                    return existing
                raise
        return row

    def _settings_out(self, row: EreceiptSettings) -> EreceiptSettingsOut:
        headers = list(row.header_lines or [])
        footers = list(row.footer_lines or [])
        if not headers:
            headers = list(DEFAULT_HEADER_LINES)
        return EreceiptSettingsOut(
            tenant_id=row.tenant_id,
            auto_print=row.auto_print,
            auto_sms=row.auto_sms,
            auto_telegram=row.auto_telegram,
            sms_enabled=row.sms_enabled,
            telegram_enabled=row.telegram_enabled,
            sms_provider_note=row.sms_provider_note,
            telegram_bot_token=row.telegram_bot_token,
            telegram_chat_hint=row.telegram_chat_hint,
            paper_width_mm=int(getattr(row, "paper_width_mm", None) or 58),
            logo_url=self._logo_url(getattr(row, "logo_path", None)),
            logo_width_percent=int(getattr(row, "logo_width_percent", None) or 40),
            show_logo=bool(getattr(row, "show_logo", True)),
            show_meta=bool(getattr(row, "show_meta", True)),
            show_items=bool(getattr(row, "show_items", True)),
            show_totals=bool(getattr(row, "show_totals", True)),
            header_lines=headers,
            footer_lines=footers,
            updated_at=row.updated_at,
        )

    def ensure_default_template(self, tenant_id: int) -> EreceiptTemplate:
        rows = list(
            self.db.scalars(
                select(EreceiptTemplate).where(EreceiptTemplate.tenant_id == tenant_id)
            ).all()
        )
        if rows:
            main = next((r for r in rows if r.is_default), rows[0])
            if not main.is_default:
                main.is_default = True
                self.db.commit()
                self.db.refresh(main)
            return main

        try:
            row = EreceiptTemplate(
                tenant_id=tenant_id,
                name="Asosiy chek",
                is_default=True,
                paper_width_mm=58,
                chars_per_line=0,
                logo_width_percent=40,
                blocks=default_blocks_classic(),
            )
            self.db.add(row)
            self.db.commit()
            self.db.refresh(row)
            return row
        except IntegrityError:
            self.db.rollback()
            existing = self.db.scalar(
                select(EreceiptTemplate).where(
                    EreceiptTemplate.tenant_id == tenant_id,
                    EreceiptTemplate.is_default.is_(True),
                )
            )
            if existing:
                return existing
            raise

    def get_settings(self, actor: StoreActor) -> EreceiptSettingsOut:
        row = self.ensure_settings(actor.tenant_id)
        return self._settings_out(row)

    def update_settings(
        self, actor: StoreActor, payload: EreceiptSettingsUpdate
    ) -> EreceiptSettingsOut:
        row = self.ensure_settings(actor.tenant_id)
        data = payload.model_dump(exclude_unset=True)
        if "header_lines" in data and data["header_lines"] is not None:
            data["header_lines"] = [str(x) for x in data["header_lines"]]
        if "footer_lines" in data and data["footer_lines"] is not None:
            data["footer_lines"] = [str(x) for x in data["footer_lines"]]
        for key, val in data.items():
            setattr(row, key, val)
        self.db.commit()
        self.db.refresh(row)
        if "paper_width_mm" in data and data["paper_width_mm"]:
            try:
                from devices.models import DeviceSettings

                drow = self.db.scalar(
                    select(DeviceSettings).where(
                        DeviceSettings.tenant_id == actor.tenant_id
                    )
                )
                if drow:
                    drow.paper_width_mm = int(data["paper_width_mm"])
                    self.db.commit()
            except Exception:
                pass
        return self._settings_out(row)

    def upload_settings_logo(self, actor: StoreActor, upload: UploadFile) -> EreceiptSettingsOut:
        row = self.ensure_settings(actor.tenant_id)
        delete_file(row.logo_path)
        row.logo_path = save_logo(actor.tenant_id, upload)
        row.show_logo = True
        self.db.commit()
        self.db.refresh(row)
        return self._settings_out(row)

    def clear_settings_logo(self, actor: StoreActor) -> EreceiptSettingsOut:
        row = self.ensure_settings(actor.tenant_id)
        delete_file(row.logo_path)
        row.logo_path = None
        self.db.commit()
        self.db.refresh(row)
        return self._settings_out(row)

    def _blocks_from_settings(self, row: EreceiptSettings) -> list[dict[str, Any]]:
        headers = list(row.header_lines or [])
        footers = list(row.footer_lines or [])
        if not headers:
            headers = list(DEFAULT_HEADER_LINES)
        return build_simple_blocks(
            show_logo=bool(row.show_logo and row.logo_path),
            header_lines=headers,
            footer_lines=footers,
            show_meta=bool(getattr(row, "show_meta", True)),
            show_items=bool(getattr(row, "show_items", True)),
            show_totals=bool(getattr(row, "show_totals", True)),
        )

    def list_presets(self) -> list[PresetOut]:
        return [PresetOut.model_validate(p) for p in DEFAULT_PRESETS]

    def placeholders(self) -> list[PlaceholderOut]:
        return [PlaceholderOut.model_validate(p) for p in PLACEHOLDER_HELP]

    def list_templates(self, actor: StoreActor) -> list[TemplateOut]:
        self.ensure_default_template(actor.tenant_id)
        rows = list(
            self.db.scalars(
                select(EreceiptTemplate)
                .where(EreceiptTemplate.tenant_id == actor.tenant_id)
                .order_by(EreceiptTemplate.is_default.desc(), EreceiptTemplate.id.asc())
            ).all()
        )
        return [self._to_template_out(r) for r in rows]

    def get_template(self, actor: StoreActor, template_id: int) -> EreceiptTemplate:
        row = self.db.scalar(
            select(EreceiptTemplate).where(
                EreceiptTemplate.id == template_id,
                EreceiptTemplate.tenant_id == actor.tenant_id,
            )
        )
        if not row:
            raise HTTPException(status_code=404, detail="Shablon topilmadi")
        return row

    def create_template(self, actor: StoreActor, payload: TemplateCreate) -> TemplateOut:
        self.ensure_default_template(actor.tenant_id)
        blocks = list(payload.blocks or [])
        name = payload.name.strip()
        paper = payload.paper_width_mm
        chars = payload.chars_per_line
        logo_w = payload.logo_width_percent

        if payload.from_preset:
            preset = next((p for p in DEFAULT_PRESETS if p["key"] == payload.from_preset), None)
            if not preset:
                raise HTTPException(status_code=400, detail="Preset topilmadi")
            blocks = copy.deepcopy(preset["blocks"])
            if not name:
                name = str(preset["name"])
            paper = int(preset["paper_width_mm"])
            chars = int(preset["chars_per_line"])
            logo_w = int(preset["logo_width_percent"])

        if not blocks:
            blocks = default_blocks_classic()

        # yangi bloklarga id
        for b in blocks:
            if not b.get("id"):
                b["id"] = uuid.uuid4().hex[:8]

        if payload.is_default:
            self._clear_default(actor.tenant_id)

        row = EreceiptTemplate(
            tenant_id=actor.tenant_id,
            name=name or "Yangi chek",
            is_default=bool(payload.is_default),
            paper_width_mm=paper,
            chars_per_line=chars,
            logo_width_percent=logo_w,
            blocks=blocks,
        )
        # Agar birinchi emas va default yo‘q — default qil
        existing = self.db.scalar(
            select(EreceiptTemplate).where(
                EreceiptTemplate.tenant_id == actor.tenant_id,
                EreceiptTemplate.is_default.is_(True),
            )
        )
        if not existing:
            row.is_default = True

        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return self._to_template_out(row)

    def _clear_default(self, tenant_id: int) -> None:
        rows = list(
            self.db.scalars(
                select(EreceiptTemplate).where(EreceiptTemplate.tenant_id == tenant_id)
            ).all()
        )
        for r in rows:
            r.is_default = False

    def update_template(
        self, actor: StoreActor, template_id: int, payload: TemplateUpdate
    ) -> TemplateOut:
        row = self.get_template(actor, template_id)
        data = payload.model_dump(exclude_unset=True)
        if "name" in data and data["name"] is not None:
            row.name = data["name"].strip()
        if "paper_width_mm" in data and data["paper_width_mm"] is not None:
            row.paper_width_mm = data["paper_width_mm"]
        if "chars_per_line" in data and data["chars_per_line"] is not None:
            row.chars_per_line = data["chars_per_line"]
        if "logo_width_percent" in data and data["logo_width_percent"] is not None:
            row.logo_width_percent = data["logo_width_percent"]
        if "blocks" in data and data["blocks"] is not None:
            blocks = list(data["blocks"])
            for b in blocks:
                if not b.get("id"):
                    b["id"] = uuid.uuid4().hex[:8]
            row.blocks = blocks
        if data.get("is_default"):
            self._clear_default(actor.tenant_id)
            row.is_default = True
        self.db.commit()
        self.db.refresh(row)
        return self._to_template_out(row)

    def set_default(self, actor: StoreActor, template_id: int) -> TemplateOut:
        row = self.get_template(actor, template_id)
        self._clear_default(actor.tenant_id)
        row.is_default = True
        self.db.commit()
        self.db.refresh(row)
        return self._to_template_out(row)

    def delete_template(self, actor: StoreActor, template_id: int) -> None:
        row = self.get_template(actor, template_id)
        count = len(
            list(
                self.db.scalars(
                    select(EreceiptTemplate).where(
                        EreceiptTemplate.tenant_id == actor.tenant_id
                    )
                ).all()
            )
        )
        if count <= 1:
            raise HTTPException(status_code=400, detail="Oxirgi shablonni o‘chirib bo‘lmaydi")
        was_default = row.is_default
        delete_file(row.logo_path)
        self.db.delete(row)
        self.db.commit()
        if was_default:
            nxt = self.db.scalar(
                select(EreceiptTemplate)
                .where(EreceiptTemplate.tenant_id == actor.tenant_id)
                .order_by(EreceiptTemplate.id.asc())
            )
            if nxt:
                nxt.is_default = True
                self.db.commit()

    def upload_logo(
        self, actor: StoreActor, template_id: int, upload: UploadFile
    ) -> TemplateOut:
        row = self.get_template(actor, template_id)
        delete_file(row.logo_path)
        row.logo_path = save_logo(actor.tenant_id, upload)
        self.db.commit()
        self.db.refresh(row)
        return self._to_template_out(row)

    def clear_logo(self, actor: StoreActor, template_id: int) -> TemplateOut:
        row = self.get_template(actor, template_id)
        delete_file(row.logo_path)
        row.logo_path = None
        self.db.commit()
        self.db.refresh(row)
        return self._to_template_out(row)

    def calc_text_stats(
        self, content: str, paper_width_mm: int, chars_per_line: int
    ) -> TextStatsOut:
        width = chars_for_paper(paper_width_mm, chars_per_line)
        return text_stats(content, width)

    def preview(self, actor: StoreActor, payload: PreviewRequest) -> PreviewOut:
        store = self._store_dict(actor)
        ctx = sample_context(store)
        items = None
        settings = self.ensure_settings(actor.tenant_id)

        paper = payload.paper_width_mm or int(settings.paper_width_mm or 58)
        chars = payload.chars_per_line if payload.chars_per_line is not None else 0
        logo_w = payload.logo_width_percent or int(settings.logo_width_percent or 40)
        logo_url = payload.logo_url or self._logo_url(settings.logo_path)
        blocks = payload.blocks

        # Eski template_id hali ishlasin (ixtiyoriy)
        if payload.template_id and blocks is None:
            row = self.get_template(actor, payload.template_id)
            paper = payload.paper_width_mm or row.paper_width_mm
            chars = (
                payload.chars_per_line
                if payload.chars_per_line is not None
                else row.chars_per_line
            )
            logo_w = payload.logo_width_percent or row.logo_width_percent
            logo_url = logo_url or self._logo_url(row.logo_path)
            blocks = list(row.blocks or [])

        if blocks is None:
            # Frontend live preview — payload matnlari
            if (
                payload.header_lines is not None
                or payload.footer_lines is not None
                or payload.show_meta is not None
                or payload.show_items is not None
                or payload.show_totals is not None
                or payload.show_logo is not None
            ):
                show_logo = (
                    bool(payload.show_logo)
                    if payload.show_logo is not None
                    else bool(settings.show_logo)
                )
                has_logo = bool(logo_url or settings.logo_path)
                blocks = build_simple_blocks(
                    show_logo=show_logo and has_logo,
                    header_lines=(
                        payload.header_lines
                        if payload.header_lines is not None
                        else list(settings.header_lines or DEFAULT_HEADER_LINES)
                    ),
                    footer_lines=(
                        payload.footer_lines
                        if payload.footer_lines is not None
                        else list(settings.footer_lines or [])
                    ),
                    show_meta=(
                        bool(payload.show_meta)
                        if payload.show_meta is not None
                        else bool(settings.show_meta)
                    ),
                    show_items=(
                        bool(payload.show_items)
                        if payload.show_items is not None
                        else bool(settings.show_items)
                    ),
                    show_totals=(
                        bool(payload.show_totals)
                        if payload.show_totals is not None
                        else bool(settings.show_totals)
                    ),
                )
            else:
                blocks = self._blocks_from_settings(settings)

        if payload.sale_id:
            from sales.models import Sale

            sale = self.db.scalar(
                select(Sale)
                .options(selectinload(Sale.lines))
                .where(Sale.id == payload.sale_id, Sale.tenant_id == actor.tenant_id)
            )
            if not sale:
                raise HTTPException(status_code=404, detail="Savdo topilmadi")
            ctx = context_from_sale(sale, store, actor.name)
            items = _sale_items(sale)

        use_logo = (
            bool(payload.show_logo)
            if payload.show_logo is not None
            else bool(settings.show_logo)
        )
        hdr = (
            payload.header_lines
            if payload.header_lines is not None
            else list(settings.header_lines or [])
        )
        ftr = (
            payload.footer_lines
            if payload.footer_lines is not None
            else list(settings.footer_lines or [])
        )
        return render_preview(
            blocks=blocks,
            paper_width_mm=paper,
            chars_per_line=chars,
            logo_url=logo_url if use_logo else None,
            logo_path=settings.logo_path if use_logo else None,
            logo_width_percent=logo_w,
            ctx=ctx,
            items=items,
            header_lines=hdr,
            footer_lines=ftr,
            show_logo=use_logo,
            show_items=(
                bool(payload.show_items)
                if payload.show_items is not None
                else bool(settings.show_items)
            ),
            show_totals=(
                bool(payload.show_totals)
                if payload.show_totals is not None
                else bool(settings.show_totals)
            ),
        )

    def render_sale(self, actor: StoreActor, sale_id: int) -> PreviewOut:
        settings = self.ensure_settings(actor.tenant_id)
        paper_mm = int(settings.paper_width_mm or 80)
        try:
            from devices.models import DeviceSettings

            dev = self.db.scalar(
                select(DeviceSettings).where(
                    DeviceSettings.tenant_id == actor.tenant_id
                )
            )
            if dev and dev.paper_width_mm:
                paper_mm = int(dev.paper_width_mm)
        except Exception:
            pass

        return self.preview(
            actor,
            PreviewRequest(
                sale_id=sale_id,
                paper_width_mm=paper_mm,
                logo_width_percent=int(settings.logo_width_percent or 40),
            ),
        )

    def send_for_sale(self, actor: StoreActor, sale_id: int, payload: SendRequest) -> SendResult:
        settings = self.ensure_settings(actor.tenant_id)
        preview = self.render_sale(actor, sale_id)
        results: list[dict[str, Any]] = []
        channels = payload.channels or []
        if not channels:
            if settings.auto_sms and settings.sms_enabled:
                channels.append("sms")
            if settings.auto_telegram and settings.telegram_enabled:
                channels.append("telegram")
            if settings.auto_print:
                channels.append("print")
        if not channels:
            channels = ["print"]

        from sales.models import Sale

        sale = self.db.scalar(
            select(Sale).where(Sale.id == sale_id, Sale.tenant_id == actor.tenant_id)
        )
        if not sale:
            raise HTTPException(status_code=404, detail="Savdo topilmadi")

        for ch in channels:
            target = None
            status = "stub"
            detail = None
            if ch == "sms":
                target = payload.phone or getattr(sale, "customer_name", None)
                if not settings.sms_enabled:
                    status = "failed"
                    detail = "SMS kanali o‘chirilgan"
                else:
                    detail = (
                        "SMS gateway ulanmagan — chek navbatga qo‘yildi (stub). "
                        f"Uzunlik: {len(preview.plain_text)} belgi."
                    )
                    status = "queued"
            elif ch == "telegram":
                target = payload.telegram_chat_id or settings.telegram_chat_hint
                if not settings.telegram_enabled:
                    status = "failed"
                    detail = "Telegram kanali o‘chirilgan"
                else:
                    detail = "Telegram bot stub — matn tayyor, yuborish keyingi bosqichda"
                    status = "queued"
            else:
                target = "printer"
                detail = f"Chop etish uchun tayyor ({preview.line_count} qator, ~{preview.approx_height_mm} mm)"
                status = "sent"

            log = EreceiptSendLog(
                tenant_id=actor.tenant_id,
                sale_id=sale_id,
                channel=ch,
                status=status,
                target=str(target) if target else None,
                detail=detail,
            )
            self.db.add(log)
            results.append(
                {
                    "channel": ch,
                    "status": status,
                    "target": target,
                    "detail": detail,
                }
            )

        self.db.commit()
        return SendResult(sale_id=sale_id, results=results)

    def print_direct(self, actor: StoreActor, payload: DirectPrintRequest) -> DirectPrintResult:
        ticket = payload.ticket
        lines: list[dict[str, Any]] = list(payload.lines or [])
        paper = payload.paper_width_mm
        if payload.sale_id:
            preview = self.render_sale(actor, payload.sale_id)
            paper = preview.paper_width_mm
            if preview.ticket:
                ticket = preview.ticket.model_dump()
            if not lines:
                lines = [ln.model_dump() for ln in preview.lines]
        if not ticket and not lines and payload.plain_text:
            lines = [{"kind": "text", "text": row} for row in payload.plain_text.splitlines()]
        if not ticket and not lines:
            return DirectPrintResult(ok=False, detail="Chop qilish uchun matn yo‘q")
        try:
            from ereceipt.windows_print import print_preview_lines

            # Resolve printer name: 1) payload -> 2) DeviceSettings -> 3) default
            target_printer = (payload.printer_name or "").strip() or None
            if not target_printer or not paper:
                try:
                    from devices.models import DeviceSettings
                    drow = self.db.scalar(
                        select(DeviceSettings).where(DeviceSettings.tenant_id == actor.tenant_id)
                    )
                    if drow:
                        if not target_printer and drow.printer_name and drow.printer_name.strip():
                            target_printer = drow.printer_name.strip()
                        if not paper and drow.paper_width_mm:
                            paper = drow.paper_width_mm
                except Exception:
                    pass

            printer = print_preview_lines(
                lines,
                printer_name=target_printer,
                paper_width_mm=paper,
                ticket=ticket,
            )
            return DirectPrintResult(
                ok=True,
                printer=printer,
                detail="Qoshida GDI/RAW orqali vertikal chek yuborildi",
            )
        except Exception as exc:  # noqa: BLE001 — klientga aniq xabar
            return DirectPrintResult(ok=False, detail=str(exc))
