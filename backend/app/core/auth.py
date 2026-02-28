# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Simple API-key authentication dependency.

Set the ``API_KEY`` environment variable to enable protection.
If ``API_KEY`` is unset the dependency is a no-op, so local
development stays frictionless.
"""

import os
import secrets

from fastapi import HTTPException, Security
from fastapi.security import APIKeyHeader

_API_KEY: str | None = os.getenv("API_KEY")

_header_scheme = APIKeyHeader(name="X-API-Key", auto_error=False)


async def require_api_key(
    api_key: str | None = Security(_header_scheme),
) -> str | None:
    """Raise 401 if API_KEY is configured and the header doesn't match."""
    if _API_KEY is None:
        # No key configured → everything is allowed (local dev)
        return None
    if api_key is None or not secrets.compare_digest(api_key, _API_KEY):
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")
    return api_key
