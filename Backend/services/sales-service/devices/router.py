from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.database import get_db
from devices.deps import StoreActor, get_devices_actor
from devices.schemas import (
    DeviceSettingsOut,
    DeviceSettingsUpdate,
    DeviceSyncIn,
    DeviceSyncOut,
)
from devices.service import DevicesService

router = APIRouter(prefix="/devices", tags=["devices"])


@router.get("/settings", response_model=DeviceSettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_devices_actor),
) -> DeviceSettingsOut:
    return DevicesService(db).get(actor)


@router.put("/settings", response_model=DeviceSettingsOut)
def update_settings(
    payload: DeviceSettingsUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_devices_actor),
) -> DeviceSettingsOut:
    return DevicesService(db).update(actor, payload)


@router.post("/sync", response_model=DeviceSyncOut)
def sync_devices(
    payload: DeviceSyncIn,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_devices_actor),
) -> DeviceSyncOut:
    return DevicesService(db).sync(actor, payload)
