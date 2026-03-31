"""
X1WORLD — Auth Router
POST /auth/register   — create account
POST /auth/login      — returns access_token + sets refresh_token HttpOnly cookie
POST /auth/refresh    — rotates refresh token, issues new access token
POST /auth/logout     — clears refresh_token cookie
"""
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Response, Request, status
from jose import JWTError

from backend.auth.schemas import RegisterRequest, LoginRequest, TokenResponse, UserPublic
from backend.auth.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from backend.config import settings
from backend.database.client import get_supabase

router = APIRouter(prefix="/auth", tags=["auth"])

REFRESH_COOKIE = "x1w_refresh"
COOKIE_MAX_AGE = settings.REFRESH_TOKEN_EXPIRE_DAYS * 86_400  # seconds


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=COOKIE_MAX_AGE,
        path="/auth/refresh",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=REFRESH_COOKIE, path="/auth/refresh")


def _persist_refresh_token(db, jti: str, user_id: str) -> None:
    """
    Persiste um registro de refresh token no banco para rastreamento de invalidação.
    Centraliza a lógica duplicada entre register, login e refresh.
    """
    db.table("refresh_tokens").insert({
        "jti": jti,
        "user_id": user_id,
        "expires_at": (
            datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        ).isoformat(),
    }).execute()


# ──────────────────────────────────────────────────────────────────────────────
# REGISTER
# ──────────────────────────────────────────────────────────────────────────────
@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, response: Response):
    db = get_supabase()

    # Check duplicate email / username
    existing = db.table("users").select("id").eq("email", body.email).execute()
    if existing.data:
        raise HTTPException(status_code=409, detail="Email already registered.")

    existing_uname = db.table("users").select("id").eq("username", body.username).execute()
    if existing_uname.data:
        raise HTTPException(status_code=409, detail="Username already taken.")

    user_id = str(uuid.uuid4())
    hashed = hash_password(body.password)

    db.table("users").insert({
        "id": user_id,
        "username": body.username,
        "email": body.email,
        "password_hash": hashed,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }).execute()

    # Create initial meta-game profile
    db.table("profiles").insert({
        "user_id": user_id,
        "username": body.username,
        "xp": 0,
        "level": 1,
        "wins": 0,
        "losses": 0,
    }).execute()

    access_token, _ = create_access_token(user_id, body.username)
    refresh_token, refresh_jti = create_refresh_token(user_id, body.username)
    _set_refresh_cookie(response, refresh_token)
    _persist_refresh_token(db, refresh_jti, user_id)

    return TokenResponse(
        access_token=access_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


# ──────────────────────────────────────────────────────────────────────────────
# LOGIN
# ──────────────────────────────────────────────────────────────────────────────
@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, response: Response):
    db = get_supabase()

    result = db.table("users").select("*").eq("email", body.email).execute()
    if not result.data:
        raise HTTPException(status_code=401, detail="Invalid credentials.")

    user = result.data[0]
    if not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials.")

    access_token, _ = create_access_token(user["id"], user["username"])
    refresh_token, refresh_jti = create_refresh_token(user["id"], user["username"])
    _set_refresh_cookie(response, refresh_token)
    _persist_refresh_token(db, refresh_jti, user["id"])

    return TokenResponse(
        access_token=access_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


# ──────────────────────────────────────────────────────────────────────────────
# REFRESH (JWT Rotation)
# ──────────────────────────────────────────────────────────────────────────────
@router.post("/refresh", response_model=TokenResponse)
async def refresh(request: Request, response: Response):
    token = request.cookies.get(REFRESH_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Refresh token missing.")

    try:
        payload = decode_token(token, expected_type="refresh")
    except JWTError as exc:
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail=str(exc)) from exc

    db = get_supabase()
    jti = payload["jti"]

    # Verify token record exists (not already rotated/revoked)
    record = db.table("refresh_tokens").select("*").eq("jti", jti).execute()
    if not record.data:
        # Potential replay attack — clear cookie, force re-login
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Refresh token already used or revoked.")

    user_id: str = payload["sub"]
    username: str = payload["username"]

    # Invalidate old token
    db.table("refresh_tokens").delete().eq("jti", jti).execute()

    # Issue new pair (rotation)
    new_access, _ = create_access_token(user_id, username)
    new_refresh, new_jti = create_refresh_token(user_id, username)
    _set_refresh_cookie(response, new_refresh)
    _persist_refresh_token(db, new_jti, user_id)

    return TokenResponse(
        access_token=new_access,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


# ──────────────────────────────────────────────────────────────────────────────
# LOGOUT
# ──────────────────────────────────────────────────────────────────────────────
@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response):
    token = request.cookies.get(REFRESH_COOKIE)
    if token:
        try:
            payload = decode_token(token, expected_type="refresh")
            db = get_supabase()
            db.table("refresh_tokens").delete().eq("jti", payload["jti"]).execute()
        except JWTError:
            pass  # Token invalid — ignore, just clear the cookie
    _clear_refresh_cookie(response)
