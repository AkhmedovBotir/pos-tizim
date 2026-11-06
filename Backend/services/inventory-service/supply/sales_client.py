from datetime import date
from decimal import Decimal

import httpx

from core.config import settings


def fetch_sold_by_product(
    authorization: str,
    *,
    date_from: date,
    date_to: date,
) -> dict[int, Decimal]:
    """Sales-service dan sotilgan miqdor. Xato bo‘lsa — bo‘sh dict."""
    url = f"{settings.sales_service_url.rstrip('/')}/reports/sold-by-product"
    params = {
        "date_from": date_from.isoformat(),
        "date_to": date_to.isoformat(),
    }
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.get(
                url,
                params=params,
                headers={"Authorization": authorization},
            )
    except httpx.HTTPError:
        return {}

    if response.status_code >= 400:
        return {}

    try:
        body = response.json()
    except Exception:
        return {}

    out: dict[int, Decimal] = {}
    for item in body.get("items") or []:
        try:
            pid = int(item["product_id"])
            qty = Decimal(str(item.get("qty") or 0))
            out[pid] = qty
        except (KeyError, TypeError, ValueError):
            continue
    return out
