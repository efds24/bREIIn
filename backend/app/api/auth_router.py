# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Auth router — POST /auth/register, POST /auth/login, GET /auth/me
"""
import asyncio
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr

from app.core.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.core.db import get_collection

router = APIRouter(prefix="/auth", tags=["auth"])

COLLECTION = "users"


def _col():
    return get_collection(COLLECTION)


# ── Request / response bodies ────────────────────────────────────────────

class RegisterBody(BaseModel):
    email: EmailStr
    name: str
    password: str


class LoginBody(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    token: str
    user: dict


class UserResponse(BaseModel):
    id: str
    email: str
    name: str


# ── Endpoints ────────────────────────────────────────────────────────────

@router.post("/register", status_code=201, response_model=AuthResponse)
async def register(body: RegisterBody):
    """Create a new user account."""

    def _check_existing():
        return _col().find_one({"email": body.email})

    existing = await asyncio.to_thread(_check_existing)
    if existing:
        raise HTTPException(409, "Ya existe una cuenta con este email.")

    user_id = uuid.uuid4().hex
    now = datetime.now(timezone.utc)
    user_doc = {
        "_id": user_id,
        "email": body.email,
        "name": body.name,
        "hashed_password": hash_password(body.password),
        "created_at": now,
    }

    def _insert():
        _col().insert_one(user_doc)

    await asyncio.to_thread(_insert)

    token = create_access_token(user_id, body.email)
    return {
        "token": token,
        "user": {"id": user_id, "email": body.email, "name": body.name},
    }


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginBody):
    """Authenticate and return a JWT token."""

    def _find_user():
        return _col().find_one({"email": body.email})

    user = await asyncio.to_thread(_find_user)
    if not user or not verify_password(body.password, user["hashed_password"]):
        raise HTTPException(401, "Email o contraseña incorrectos.")

    token = create_access_token(user["_id"], user["email"])
    return {
        "token": token,
        "user": {"id": user["_id"], "email": user["email"], "name": user["name"]},
    }


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    """Return the authenticated user's profile."""

    def _find():
        return _col().find_one({"_id": current_user["user_id"]})

    user = await asyncio.to_thread(_find)
    if not user:
        raise HTTPException(404, "User not found")
    return {"id": user["_id"], "email": user["email"], "name": user["name"]}
