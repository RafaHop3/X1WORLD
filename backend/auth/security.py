"""
X1WORLD — Auth Security Utilities
JWT creation/verification + password hashing via bcrypt.
Access Token: 15 min | Refresh Token: 7 days (stored as HttpOnly cookie).
"""
from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid

from jose import JWTError, jwt
from passlib.context import CryptContext

from backend.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# ─── Password Helpers ─────────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


# ─── Token Helpers ────────────────────────────────────────────────────────────

def create_access_token(user_id: str, username: str) -> tuple[str, str]:
    """
    Returns (token, jti).
    Short-lived (ACCESS_TOKEN_EXPIRE_MINUTES). Used in Authorization header.
    """
    jti = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub": user_id,
        "username": username,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": jti,
        "type": "access",
    }
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return token, jti


def create_refresh_token(user_id: str, username: str) -> tuple[str, str]:
    """
    Returns (token, jti).
    Long-lived (REFRESH_TOKEN_EXPIRE_DAYS). Stored in HttpOnly cookie.
    Each use generates a NEW token and invalidates the old one (rotation).
    """
    jti = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    payload = {
        "sub": user_id,
        "username": username,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": jti,
        "type": "refresh",
    }
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return token, jti


def decode_token(token: str, expected_type: str = "access") -> dict:
    """
    Decodes and validates a JWT. Raises JWTError on failure.
    Also checks the 'type' claim to prevent using refresh tokens as access tokens.
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError as exc:
        raise JWTError(f"Invalid token: {exc}") from exc

    if payload.get("type") != expected_type:
        raise JWTError(f"Expected token type '{expected_type}', got '{payload.get('type')}'.")

    return payload
