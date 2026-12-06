from pathlib import Path
import uuid
from fastapi import UploadFile

from app.core.config import get_settings
from app.core.exceptions import EstoraError

ALLOWED_MIME_TYPES = {
    "image/jpeg": b"\xff\xd8\xff",
    "image/png": b"\x89PNG",
    "image/webp": b"RIFF",
}


async def save_validated_media(file: UploadFile) -> dict:
    """Validates MIME type, magic bytes, and size before storing to S3 or local uploads."""
    settings = get_settings()
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_MIME_TYPES:
        raise EstoraError(
            "Unsupported media type. Only JPEG, PNG, and WebP images are permitted.",
            status_code=400,
            code="INVALID_FILE_TYPE",
        )

    raw = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(raw) == 0 or len(raw) > max_bytes:
        raise EstoraError(
            f"File size must be between 1 byte and {settings.MAX_UPLOAD_SIZE_MB} MB.",
            status_code=400,
            code="INVALID_FILE_SIZE",
        )

    expected_magic = ALLOWED_MIME_TYPES[content_type]
    if not raw.startswith(expected_magic):
        raise EstoraError(
            "File signature does not match declared image MIME type.",
            status_code=400,
            code="INVALID_FILE_SIGNATURE",
        )

    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[content_type]
    key = f"properties/{uuid.uuid4()}.{ext}"

    if settings.STORAGE_BACKEND == "s3" and settings.S3_ACCESS_KEY_ID:
        import boto3

        s3 = boto3.client(
            "s3",
            endpoint_url=settings.S3_ENDPOINT_URL or None,
            aws_access_key_id=settings.S3_ACCESS_KEY_ID,
            aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
            region_name=settings.S3_REGION,
        )
        s3.put_object(
            Bucket=settings.S3_BUCKET_NAME,
            Key=key,
            Body=raw,
            ContentType=content_type,
        )
        url = f"{settings.S3_ENDPOINT_URL.rstrip('/')}/{settings.S3_BUCKET_NAME}/{key}"
    else:
        upload_root = Path(settings.LOCAL_UPLOAD_DIR)
        target = upload_root / key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)
        url = f"/uploads/{key}"

    return {
        "url": url,
        "storage_key": key,
        "mime_type": content_type,
        "file_size_bytes": len(raw),
    }
