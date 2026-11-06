from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from devices.deps import StoreActor
from devices.models import DeviceSettings
from devices.schemas import DeviceSettingsOut, DeviceSettingsUpdate, DeviceSyncIn, DeviceSyncOut


class DevicesService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def ensure(self, tenant_id: int) -> DeviceSettings:
        row = self.db.scalar(
            select(DeviceSettings).where(DeviceSettings.tenant_id == tenant_id)
        )
        if row:
            return row
        try:
            row = DeviceSettings(tenant_id=tenant_id)
            self.db.add(row)
            self.db.commit()
            self.db.refresh(row)
            return row
        except IntegrityError:
            self.db.rollback()
            existing = self.db.scalar(
                select(DeviceSettings).where(DeviceSettings.tenant_id == tenant_id)
            )
            if existing:
                return existing
            raise

    def get(self, actor: StoreActor) -> DeviceSettingsOut:
        return DeviceSettingsOut.model_validate(self.ensure(actor.tenant_id))

    def update(self, actor: StoreActor, payload: DeviceSettingsUpdate) -> DeviceSettingsOut:
        row = self.ensure(actor.tenant_id)
        data = payload.model_dump(exclude_unset=True)
        for k, v in data.items():
            setattr(row, k, v.strip() if isinstance(v, str) else v)
        self.db.commit()
        self.db.refresh(row)
        if "paper_width_mm" in data and data["paper_width_mm"]:
            try:
                from ereceipt.models import EreceiptSettings

                erow = self.db.scalar(
                    select(EreceiptSettings).where(
                        EreceiptSettings.tenant_id == actor.tenant_id
                    )
                )
                if erow:
                    erow.paper_width_mm = int(data["paper_width_mm"])
                    self.db.commit()
            except Exception:
                pass
        return DeviceSettingsOut.model_validate(row)

    def sync(self, actor: StoreActor, payload: DeviceSyncIn) -> DeviceSyncOut:
        row = self.ensure(actor.tenant_id)
        if payload.printer_name:
            row.printer_name = payload.printer_name.strip()
        parts: list[str] = []
        if payload.printer_found:
            parts.append(f"Printer: {row.printer_name}")
        else:
            parts.append("Printer topilmadi / tanlanmagan")
        if payload.scanner_ready:
            parts.append(f"Skaner: {row.scanner_name}")
        else:
            parts.append("Skaner kutilmoqda (HID)")
        note = payload.note or " · ".join(parts)
        row.last_sync_at = datetime.now(timezone.utc)
        row.last_sync_note = note[:255]
        self.db.commit()
        self.db.refresh(row)
        return DeviceSyncOut(
            ok=payload.printer_found or payload.scanner_ready,
            settings=DeviceSettingsOut.model_validate(row),
            detail=note,
        )
