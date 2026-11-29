from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class PlatformAgentSettingsOut(BaseModel):
    agent_bot_token_set: bool = False
    agent_bot_token_masked: str | None = None
    agent_bot_username: str | None = None
    agent_bot_active: bool = False
    ovozai_api_key_set: bool = False
    ovozai_api_key_masked: str | None = None
    ovozai_webhook_secret_set: bool = False
    updated_at: datetime | None = None


class PlatformAgentSettingsUpdate(BaseModel):
    agent_bot_token: str | None = Field(default=None, max_length=255)
    agent_bot_active: bool | None = None
    ovozai_api_key: str | None = Field(default=None, max_length=255)
    ovozai_webhook_secret: str | None = Field(default=None, max_length=255)
    clear_agent_bot_token: bool = False
    clear_ovozai_api_key: bool = False
    clear_ovozai_webhook_secret: bool = False


class PlatformAgentVerifyOut(BaseModel):
    ok: bool
    username: str | None = None
    detail: str | None = None


class AgentDraftLineIn(BaseModel):
    id: int | None = None
    product_id: int | None = None
    product_name: str = Field(default="", max_length=255)
    product_barcode: str | None = Field(default=None, max_length=64)
    qty: Decimal = Field(gt=0)
    buy_price: Decimal | None = Field(default=None, ge=0)
    sell_price: Decimal | None = Field(default=None, ge=0)
    sort_order: int = 0


class AgentDraftLineOut(BaseModel):
    id: int
    product_id: int | None
    product_name: str
    product_barcode: str | None
    qty: Decimal
    buy_price: Decimal | None
    sell_price: Decimal | None
    sort_order: int

    model_config = {"from_attributes": True}


class AgentDraftOut(BaseModel):
    id: int
    tenant_id: int
    branch_id: int
    status: str
    input_mode: str
    telegram_user_id: str | None
    telegram_chat_id: str | None
    telegram_username: str | None
    note: str | None
    raw_transcript: str | None
    created_at: datetime
    reviewed_at: datetime | None
    reviewed_by_name: str | None
    receipt_id: int | None
    lines: list[AgentDraftLineOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class AgentDraftPageOut(BaseModel):
    items: list[AgentDraftOut]
    total: int
    page: int
    page_size: int
    pages: int


class AgentDraftUpdate(BaseModel):
    note: str | None = None
    lines: list[AgentDraftLineIn] | None = None
