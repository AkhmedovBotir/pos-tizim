from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from core.database import get_db
from ereceipt.deps import StoreActor, get_ereceipt_actor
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
from ereceipt.service import EreceiptService
from ereceipt.storage import MEDIA_ROOT, absolute_path

router = APIRouter(prefix="/ereceipt", tags=["ereceipt"])


@router.get("/settings", response_model=EreceiptSettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> EreceiptSettingsOut:
    return EreceiptService(db).get_settings(actor)


@router.put("/settings", response_model=EreceiptSettingsOut)
def update_settings(
    payload: EreceiptSettingsUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> EreceiptSettingsOut:
    return EreceiptService(db).update_settings(actor, payload)


@router.post("/settings/logo", response_model=EreceiptSettingsOut)
async def upload_settings_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> EreceiptSettingsOut:
    return EreceiptService(db).upload_settings_logo(actor, file)


@router.delete("/settings/logo", response_model=EreceiptSettingsOut)
def clear_settings_logo(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> EreceiptSettingsOut:
    return EreceiptService(db).clear_settings_logo(actor)


@router.get("/presets", response_model=list[PresetOut])
def list_presets(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> list[PresetOut]:
    _ = db
    _ = actor
    return EreceiptService(db).list_presets()


@router.get("/placeholders", response_model=list[PlaceholderOut])
def placeholders(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> list[PlaceholderOut]:
    _ = db
    _ = actor
    return EreceiptService(db).placeholders()


@router.get("/templates", response_model=list[TemplateOut])
def list_templates(
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> list[TemplateOut]:
    return EreceiptService(db).list_templates(actor)


@router.post("/templates", response_model=TemplateOut, status_code=status.HTTP_201_CREATED)
def create_template(
    payload: TemplateCreate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> TemplateOut:
    return EreceiptService(db).create_template(actor, payload)


@router.put("/templates/{template_id}", response_model=TemplateOut)
def update_template(
    template_id: int,
    payload: TemplateUpdate,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> TemplateOut:
    return EreceiptService(db).update_template(actor, template_id, payload)


@router.post("/templates/{template_id}/set-default", response_model=TemplateOut)
def set_default(
    template_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> TemplateOut:
    return EreceiptService(db).set_default(actor, template_id)


@router.delete("/templates/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_template(
    template_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> None:
    EreceiptService(db).delete_template(actor, template_id)


@router.post("/templates/{template_id}/logo", response_model=TemplateOut)
async def upload_logo(
    template_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> TemplateOut:
    return EreceiptService(db).upload_logo(actor, template_id, file)


@router.delete("/templates/{template_id}/logo", response_model=TemplateOut)
def clear_logo(
    template_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> TemplateOut:
    return EreceiptService(db).clear_logo(actor, template_id)


@router.get("/text-stats", response_model=TextStatsOut)
def get_text_stats(
    content: str = Query(""),
    paper_width_mm: int = Query(58, ge=40, le=120),
    chars_per_line: int = Query(0, ge=0, le=80),
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> TextStatsOut:
    _ = actor
    return EreceiptService(db).calc_text_stats(content, paper_width_mm, chars_per_line)


@router.post("/preview", response_model=PreviewOut)
def preview(
    payload: PreviewRequest,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> PreviewOut:
    return EreceiptService(db).preview(actor, payload)


@router.get("/render/{sale_id}", response_model=PreviewOut)
def render_sale(
    sale_id: int,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> PreviewOut:
    return EreceiptService(db).render_sale(actor, sale_id)


@router.post("/send/{sale_id}", response_model=SendResult)
def send_sale(
    sale_id: int,
    payload: SendRequest,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> SendResult:
    return EreceiptService(db).send_for_sale(actor, sale_id, payload)


@router.post("/print-direct", response_model=DirectPrintResult)
def print_direct(
    payload: DirectPrintRequest,
    db: Session = Depends(get_db),
    actor: StoreActor = Depends(get_ereceipt_actor),
) -> DirectPrintResult:
    """Oynasiz chop — sales-service Windows + Xprinter ulanganda."""
    return EreceiptService(db).print_direct(actor, payload)


@router.get("/media/{path:path}")
def serve_media(path: str) -> FileResponse:
    """Logo fayllari — authsiz (faqat UUID yo‘l)."""
    full = absolute_path(path)
    if not full.is_file() or MEDIA_ROOT.resolve() not in full.resolve().parents:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Fayl topilmadi")
    return FileResponse(full)
