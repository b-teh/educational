"""
Supabase Storage helpers.

Buckets (create once in Supabase dashboard, set to private):
  - exam-pdfs        : original uploaded PDFs, path = {user_id}/{source_id}.pdf
  - question-images  : cropped diagram PNGs,   path = {user_id}/{question_id}.png
"""
import io
from supabase import create_client, Client
from config import get_settings

PDF_BUCKET   = "exam-pdfs"
IMAGE_BUCKET = "question-images"

SIGNED_URL_TTL = 3600   # seconds


def _client() -> Client:
    s = get_settings()
    return create_client(s.supabase_url, s.supabase_service_role_key)


def upload_pdf(user_id: str, source_id: str, file_bytes: bytes) -> str:
    """Upload raw PDF bytes; returns storage path."""
    path = f"{user_id}/{source_id}.pdf"
    _client().storage.from_(PDF_BUCKET).upload(
        path, file_bytes, {"content-type": "application/pdf", "upsert": "true"}
    )
    return path


def download_pdf(storage_path: str) -> bytes:
    """Download PDF bytes from storage."""
    return _client().storage.from_(PDF_BUCKET).download(storage_path)


def upload_image(user_id: str, question_id: str, image_bytes: bytes) -> str:
    """Upload PNG crop; returns storage path."""
    path = f"{user_id}/{question_id}.png"
    _client().storage.from_(IMAGE_BUCKET).upload(
        path, image_bytes, {"content-type": "image/png", "upsert": "true"}
    )
    return path


def signed_url(bucket: str, path: str, ttl: int = SIGNED_URL_TTL) -> str:
    """Return a short-lived signed URL for private bucket access."""
    resp = _client().storage.from_(bucket).create_signed_url(path, ttl)
    return resp["signedURL"]


def pdf_signed_url(path: str) -> str:
    return signed_url(PDF_BUCKET, path)


def image_signed_url(path: str) -> str:
    return signed_url(IMAGE_BUCKET, path)
