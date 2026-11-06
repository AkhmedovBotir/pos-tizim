import httpx
from fastapi import HTTPException

from core.config import settings


def extract_primary_image(product: dict) -> str | None:
    images = product.get("images")
    if isinstance(images, list) and images:
        first = images[0]
        if isinstance(first, dict):
            url = first.get("url")
            if isinstance(url, str) and url.strip():
                return url.strip()
    return None


def fetch_product(product_id: int, authorization: str) -> dict:
    url = f"{settings.catalog_service_url.rstrip('/')}/products/{product_id}"
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.get(url, headers={"Authorization": authorization})
    except httpx.ConnectError as exc:
        raise HTTPException(status_code=502, detail="Catalog service ishlamayapti") from exc

    if response.status_code == 404:
        raise HTTPException(status_code=400, detail="Katalog mahsuloti topilmadi")
    if response.status_code >= 400:
        detail = "Katalogdan o‘qib bo‘lmadi"
        try:
            body = response.json()
            if isinstance(body.get("detail"), str):
                detail = body["detail"]
        except Exception:
            pass
        raise HTTPException(status_code=response.status_code, detail=detail)
    return response.json()


def fetch_images_map(product_ids: list[int]) -> dict[int, str]:
    unique_ids = sorted({int(pid) for pid in product_ids if pid})
    if not unique_ids:
        return {}
    url = f"{settings.catalog_service_url.rstrip('/')}/products/images-map"
    ids_param = ",".join(str(pid) for pid in unique_ids[:200])
    try:
        with httpx.Client(timeout=5.0) as client:
            response = client.get(url, params={"ids": ids_param})
        if response.status_code >= 400:
            return {}
        data = response.json()
        if not isinstance(data, dict):
            return {}
        out: dict[int, str] = {}
        for k, v in data.items():
            if str(k).isdigit() and isinstance(v, str) and v.strip():
                out[int(k)] = v.strip()
        return out
    except Exception:
        return {}
