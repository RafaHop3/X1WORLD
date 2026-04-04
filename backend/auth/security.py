from datetime import datetime, timedelta, timezone
from typing import Optional
import types
import uuid

# -- bcrypt 4.x removed __about__; passlib 1.7.4 still reads it. Patch early. --
import bcrypt as _bcrypt_mod
if not hasattr(_bcrypt_mod, "__about__"):
        _bcrypt_mod.__about__ = types.SimpleNamespace(__version__=_bcrypt_mod.__version__)

from jose import JWTError, jwt
from passlib.context import CryptContext

from backend.config import settings

# --- Password Hashing ---
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
        return pwd_context.hash(password)

# --- JWT Tokens ---
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
        to_encode = data.copy()
        if expires_delta:
                    expire = datetime.now(timezone.utc) + expires_delta
else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=15)
        to_encode.update({"exp": expire})
        encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.ALGORITHM)
        return encoded_jwt

def create_refresh_token(data: dict):
        expire = datetime.now(timezone.utc) + timedelta(days=7)
        to_encode = data.copy()
        to_encode.update({"exp": expire, "type": "refresh"})
        encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.ALGORITHM)
        return encoded_jwt

def decode_token(token: str) -> Optional[dict]:
        try:
                    payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.ALGORITHM])
                    return payload
except JWTError:
        return None
