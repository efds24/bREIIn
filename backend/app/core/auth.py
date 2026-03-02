# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Authentication utilities — API-key (for extensions) and JWT (for users).

Environment variables:
  API_KEY   – static key for server-to-server / extension auth
  JWT_SECRET – secret for signing JWT tokens (required in production)
"""
import os
import secrets
from datetime import datetime, timezone, timedelta

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Security
from fastapi.security import APIKeyHeader, HTTPAuthorizationCredentials, HTTPBearer

# ── Static API key (legacy / extensions) ──────────────────────────────────
_API_KEY: str | None = os.getenv("API_KEY")
_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

# ── JWT config ────────────────────────────────────────────────────────────
_JWT_SECRET: str = os.getenv("JWT_SECRET", "dev-secret-change-me")
_JWT_ALGORITHM = "HS256"
_JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "72"))

_bearer = HTTPBearer(auto_error=False)


# ── Password helpers ─────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


# ── JWT helpers ──────────────────────────────────────────────────────────

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=_JWT_EXPIRE_HOURS),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, _JWT_SECRET, algorithm=_JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, _JWT_SECRET, algorithms=[_JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")


# ── Dependencies ─────────────────────────────────────────────────────────

async def require_api_key(
    api_key: str | None = Security(_api_key_header),
) -> str | None:
    """Raise 401 if API_KEY is configured and the header doesn't match."""
    if _API_KEY is None:
        return None
    if api_key is None or not secrets.compare_digest(api_key, _API_KEY):
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")
    return api_key


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Security(_bearer),
    api_key: str | None = Security(_api_key_header),
) -> dict:
    """
    Authenticate via JWT Bearer token OR API key.
    Returns a dict with at least {"user_id": str}.
    For API-key auth the user_id is "__api_key__".
    """
    # Try JWT first
    if credentials and credentials.credentials:
        payload = decode_token(credentials.credentials)
        return {"user_id": payload["sub"], "email": payload.get("email", "")}

    # Fall back to API key
    if _API_KEY is None:
        # No key configured → local dev, use a default user
        return {"user_id": "__dev__", "email": "dev@local"}
    if api_key and secrets.compare_digest(api_key, _API_KEY):
        return {"user_id": "__api_key__", "email": ""}

    raise HTTPException(status_code=401, detail="Authentication required.")
