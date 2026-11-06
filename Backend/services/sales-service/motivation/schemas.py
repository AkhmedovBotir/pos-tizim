from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


LevelName = Literal["none", "bronze", "silver", "gold", "platinum"]
SortBy = Literal["points", "sales", "count"]
SubjectType = Literal["owner", "employee"]


class MotivationSettingsOut(BaseModel):
    id: int
    tenant_id: int
    is_active: bool
    daily_goal: Decimal
    monthly_goal: Decimal
    points_per_sale: Decimal
    points_per_100k: Decimal
    level_bronze: Decimal
    level_silver: Decimal
    level_gold: Decimal
    level_platinum: Decimal
    note: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MotivationSettingsUpdate(BaseModel):
    is_active: bool | None = None
    daily_goal: Decimal | None = Field(default=None, ge=0)
    monthly_goal: Decimal | None = Field(default=None, ge=0)
    points_per_sale: Decimal | None = Field(default=None, ge=0)
    points_per_100k: Decimal | None = Field(default=None, ge=0)
    level_bronze: Decimal | None = Field(default=None, ge=0)
    level_silver: Decimal | None = Field(default=None, ge=0)
    level_gold: Decimal | None = Field(default=None, ge=0)
    level_platinum: Decimal | None = Field(default=None, ge=0)
    note: str | None = Field(default=None, max_length=500)


class MotivationPersonRow(BaseModel):
    rank: int
    subject_type: SubjectType
    employee_id: int | None
    display_name: str
    sales_count: int
    sales_total: Decimal
    points: Decimal
    level: LevelName
    is_me: bool = False


class MotivationLeaderboardOut(BaseModel):
    date_from: date
    date_to: date
    sort_by: SortBy
    settings: MotivationSettingsOut
    people: list[MotivationPersonRow]
    total_sales: Decimal
    total_count: int
    my_rank: int | None = None


class MotivationMeOut(BaseModel):
    date_from: date
    date_to: date
    person: MotivationPersonRow | None
    settings: MotivationSettingsOut
    today_sales: Decimal
    month_sales: Decimal
    daily_goal: Decimal
    monthly_goal: Decimal
    daily_progress_pct: Decimal
    monthly_progress_pct: Decimal
