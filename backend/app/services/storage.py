from abc import ABC, abstractmethod
from pathlib import Path
import re
import shutil
import uuid

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings

ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

ALLOWED_DOCUMENT_TYPES: dict[str, str] = {
    **ALLOWED_IMAGE_TYPES,
    "application/pdf": ".pdf",
}
ALLOWED_DOCUMENT_EXTENSIONS = {*ALLOWED_EXTENSIONS, ".pdf"}
MAX_REGISTRATION_DOCUMENT_BYTES = 5 * 1024 * 1024
REGISTRATION_FILE_REF_RE = re.compile(r"^[0-9a-f]{32}\.(pdf|jpg|jpeg|png|webp)$")


def _matches_image_signature(content: bytes, content_type: str) -> bool:
    """Verify actual image file magic bytes so spoofed Content-Type headers are rejected."""
    if content_type == "image/png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/jpeg":
        return content.startswith(b"\xff\xd8\xff")
    if content_type == "image/webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    return False


def _matches_document_signature(content: bytes, content_type: str) -> bool:
    """Verify PDF or image magic bytes for strict form attachment security."""
    if content_type == "application/pdf":
        return content.lstrip().startswith(b"%PDF-")
    return _matches_image_signature(content, content_type)


class StorageProvider(ABC):
    """Storage interface so local disk storage can be swapped for S3/Cloudinary later."""

    @abstractmethod
    async def save_image(self, file: UploadFile, subfolder: str = "general") -> str:
        """Persist an uploaded image and return its public URL path."""

    @abstractmethod
    async def save_registration_document(
        self, file: UploadFile, event_id: int
    ) -> tuple[str, str, int]:
        """Persist a private PDF/image form upload (<= 5 MB) and return (file_ref, safe_name, bytes)."""

    @abstractmethod
    def get_registration_document_path(self, event_id: int, file_ref: str) -> Path | None:
        """Resolve an existing private registration document safely, or return None."""

    @abstractmethod
    def delete_event_documents(self, event_id: int) -> None:
        """Remove private registration attachments when an event is deleted."""


class LocalStorageProvider(StorageProvider):
    """Stores validated uploads on local disk (public images + private registration documents)."""

    def __init__(
        self,
        base_dir: Path | None = None,
        private_base_dir: Path | None = None,
        max_size_mb: int | None = None,
    ) -> None:
        self.base_dir = base_dir or settings.upload_path
        self.private_base_dir = private_base_dir or settings.private_upload_path
        self.max_size_bytes = (max_size_mb or settings.MAX_UPLOAD_SIZE_MB) * 1024 * 1024

    async def save_image(self, file: UploadFile, subfolder: str = "general") -> str:
        if file.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported image format. Allowed types: JPEG, PNG, WebP.",
            )

        if file.filename:
            ext = Path(file.filename).suffix.lower()
            if ext and ext not in ALLOWED_EXTENSIONS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Unsupported file extension. Allowed extensions: .jpg, .jpeg, .png, .webp.",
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
        if not _matches_image_signature(content, file.content_type):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file contents do not match a valid JPEG, PNG, or WebP image.",
            )

        safe_folder = "".join(ch for ch in subfolder if ch.isalnum() or ch in ("-", "_")) or "general"
        target_dir = self.base_dir / safe_folder
        target_dir.mkdir(parents=True, exist_ok=True)

        extension = ALLOWED_IMAGE_TYPES[file.content_type]
        filename = f"{uuid.uuid4().hex}{extension}"
        (target_dir / filename).write_bytes(content)

        return f"/uploads/{safe_folder}/{filename}"

    async def save_registration_document(
        self, file: UploadFile, event_id: int
    ) -> tuple[str, str, int]:
        if file.content_type not in ALLOWED_DOCUMENT_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only PDF or image files (PNG, JPEG, WebP) are allowed.",
            )

        original_name = Path(file.filename or "attachment").name
        ext = Path(original_name).suffix.lower()
        if ext and ext not in ALLOWED_DOCUMENT_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported file extension. Allowed extensions: .pdf, .jpg, .jpeg, .png, .webp.",
            )

        content = await file.read()
        if not content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is empty.",
            )
        if len(content) > MAX_REGISTRATION_DOCUMENT_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file exceeds the 5 MB limit.",
            )
        if not _matches_document_signature(content, file.content_type):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File contents do not match a valid PDF, PNG, JPEG, or WebP file.",
            )

        target_dir = self.private_base_dir / f"event_{event_id}"
        target_dir.mkdir(parents=True, exist_ok=True)

        extension = ALLOWED_DOCUMENT_TYPES[file.content_type]
        stored_ref = f"{uuid.uuid4().hex}{extension}"
        (target_dir / stored_ref).write_bytes(content)

        safe_display = re.sub(r"[^a-zA-Z0-9._ \-]", "_", original_name).strip("._ ")
        if not safe_display:
            safe_display = f"attachment{extension}"
        safe_display = safe_display[:120]

        return stored_ref, safe_display, len(content)

    def get_registration_document_path(self, event_id: int, file_ref: str) -> Path | None:
        cleaned = file_ref.strip()
        if not REGISTRATION_FILE_REF_RE.match(cleaned):
            return None
        candidate = (self.private_base_dir / f"event_{event_id}" / cleaned).resolve()
        expected_parent = (self.private_base_dir / f"event_{event_id}").resolve()
        if candidate.parent != expected_parent or not candidate.is_file():
            return None
        return candidate

    def delete_event_documents(self, event_id: int) -> None:
        target_dir = self.private_base_dir / f"event_{event_id}"
        shutil.rmtree(target_dir, ignore_errors=True)


storage_provider = LocalStorageProvider()
