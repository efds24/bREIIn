# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Object storage — uploads files to a Google Cloud Storage bucket.
The GCS client is synchronous; calls are wrapped in asyncio.to_thread.

Authentication (pick one):
  - Set GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
  - Set GCS_CREDENTIALS_JSON='{...}' with the JSON content inline
  - On GCP (Cloud Run, GCE, etc.) the default service account is used automatically.
"""
import asyncio
import json
import os
import uuid

from google.cloud import storage
from google.oauth2 import service_account


def _get_client() -> storage.Client:
    """Build a GCS client from env config."""
    inline_json = os.getenv("GCS_CREDENTIALS_JSON")
    if inline_json:
        info = json.loads(inline_json)
        creds = service_account.Credentials.from_service_account_info(
            info,
            scopes=["https://www.googleapis.com/auth/cloud-platform"],
        )
        return storage.Client(project=info.get("project_id"), credentials=creds)
    # Falls back to GOOGLE_APPLICATION_CREDENTIALS or ADC
    project = os.getenv("GCS_PROJECT")
    return storage.Client(project=project) if project else storage.Client()


def _upload_sync(
    file_bytes: bytes,
    key: str,
    content_type: str,
) -> str:
    """Synchronous upload — run via asyncio.to_thread."""
    bucket_name = os.environ["GCS_BUCKET"]
    public = os.getenv("GCS_PUBLIC", "false").lower() == "true"
    ttl = int(os.getenv("GCS_PRESIGN_TTL", 86400))

    client = _get_client()
    bucket = client.bucket(bucket_name)
    blob = bucket.blob(key)
    blob.upload_from_string(file_bytes, content_type=content_type)

    if public:
        return f"https://storage.googleapis.com/{bucket_name}/{key}"
    else:
        import datetime
        url = blob.generate_signed_url(
            expiration=datetime.timedelta(seconds=ttl),
            method="GET",
            version="v4",
        )
        return url


async def upload_file(
    file_bytes: bytes,
    filename: str,
    content_type: str = "application/octet-stream",
    folder: str = "documents",
) -> str:
    """
    Uploads `file_bytes` to the configured GCS bucket.
    Returns a public or signed URL to download the file.
    """
    ext = ("." + filename.rsplit(".", 1)[-1]) if "." in filename else ""
    key = f"{folder}/{uuid.uuid4().hex}{ext}"
    return await asyncio.to_thread(_upload_sync, file_bytes, key, content_type)


def _delete_sync(key: str) -> None:
    """Synchronous delete — run via asyncio.to_thread."""
    bucket_name = os.environ["GCS_BUCKET"]
    client = _get_client()
    bucket = client.bucket(bucket_name)
    blob = bucket.blob(key)
    blob.delete()


async def delete_file(file_url: str) -> None:
    """
    Delete a file from GCS given its URL.
    Extracts the blob key from the URL and deletes it.
    """
    bucket_name = os.environ.get("GCS_BUCKET", "")
    if not bucket_name:
        return
    # Public URL format: https://storage.googleapis.com/BUCKET/KEY
    prefix = f"https://storage.googleapis.com/{bucket_name}/"
    if file_url.startswith(prefix):
        key = file_url[len(prefix):]
    elif f"/{bucket_name}/" in file_url:
        # Signed URL — extract key after /BUCKET/
        key = file_url.split(f"/{bucket_name}/", 1)[1].split("?")[0]
    else:
        return
    await asyncio.to_thread(_delete_sync, key)
