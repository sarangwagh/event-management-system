from fastapi import APIRouter, Depends, File, Query, UploadFile

from app.core.deps import get_current_org
from app.models.organization import Organization
from app.services.storage import storage_provider

router = APIRouter(prefix="/api/uploads", tags=["uploads"])

ALLOWED_FOLDERS = {"events", "landing", "organizations"}


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    folder: str = Query(default="events"),
    _current_org: Organization = Depends(get_current_org),
) -> dict[str, str]:
    """Validate and save an uploaded image for an authenticated organization."""
    target_folder = folder if folder in ALLOWED_FOLDERS else "events"
    url = await storage_provider.save_image(file, subfolder=target_folder)
    return {"url": url}
