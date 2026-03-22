"""
X1WORLD — Auth Schemas
Pydantic models for strict input validation. If a field expects an int,
a string or any other type is rejected immediately (Anti-Injection).
"""
from pydantic import BaseModel, EmailStr, Field, field_validator
import re


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9_]+$")
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter.")
        if not re.search(r"[0-9]", v):
            raise ValueError("Password must contain at least one digit.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds


class TokenPayload(BaseModel):
    sub: str           # user_id
    username: str
    exp: int
    iat: int
    jti: str           # JWT ID — used for refresh token invalidation


class RefreshTokenRecord(BaseModel):
    jti: str
    user_id: str
    expires_at: str    # ISO datetime string


class UserPublic(BaseModel):
    id: str
    username: str
    email: str
