"""
X1WORLD — Database Client (Supabase + PgBouncer)
Singleton Supabase client. Always uses port 6543 (Transaction Mode PgBouncer)
to keep connections within Supabase free-tier limits.
"""
from functools import lru_cache

from supabase import create_client, Client

from backend.config import settings


@lru_cache(maxsize=1)
def get_supabase() -> Client:
    """
    Returns a singleton Supabase client.
    The Service Role key is used server-side to bypass Row Level Security
    where necessary (admin operations).
    """
    return create_client(
        supabase_url=settings.SUPABASE_URL,
        supabase_key=settings.SUPABASE_SERVICE_ROLE_KEY,
    )
