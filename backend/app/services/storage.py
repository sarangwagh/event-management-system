from abc import ABC, abstractmethod
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings

ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


class StorageProvider(ABC):
    """Storage interface so local disk storage can be swapped for S3/Cloudinary later."""

    @abstractmethod
    async def save_image(self, file: UploadFile, subfolder: str = "general") -> str:
        """Persist an uploaded image and return its public URL path."""


class LocalStorageProvider(StorageProvider):
    """Stores validated image uploads on local disk under UPLOAD_DIR."""

    def __init__(self, base_dir: Path | None = None, max_size_mb: int | None = None) -> None:
        self.base_dir = base_dir or settings.upload_path
        self.max_size_bytes = (max_size_mb or settings.MAX_UPLOAD_SIZE_MB) * 1024 * 1024

    async def save_image(self, file: UploadFile, subfolder: str = "general") -> str:
        if file.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported image format. Allowed types: JPEG, PNG, WebP.",
            )

        content = await file.read()
        if not content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file is empty.",
            )
        if len(content) > self.max_size_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Image exceeds maximum size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
            )

        safe_folder = "".join(ch for ch in subfolder if ch.isalnum() or ch in ("-", "_")) or "general"
        target_dir = self.base_dir / safe_folder
        target_dir.mkdir(parents=True, exist_ok=True)

        extension = ALLOWED_IMAGE_TYPES[file.content_type]
        filename = f"{uuid.uuid4().hex}{extension}"
        (target_dir / filename).write_bytes(content)

        return f"/uploads/{safe_folder}/{filename}"


storage_provider = LocalStorageProvider()
