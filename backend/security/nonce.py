"""
X1WORLD — Nonce Store (Anti-Replay Attack)
Maintains a set of already-processed nonces with a TTL.
If the same nonce is received twice within NONCE_TTL_SECONDS, the action is rejected.
This prevents replay attacks on critical actions (e.g., use item, cast skill).
"""
import asyncio
import time
from typing import Dict

from backend.config import settings


class NonceStore:
    """
    In-memory nonce store with TTL-based eviction.
    For production with multiple instances use Redis instead.
    """

    def __init__(self, ttl: int = settings.NONCE_TTL_SECONDS):
        self._store: Dict[str, float] = {}  # nonce -> expiry timestamp
        self._ttl = ttl

    def _evict_expired(self) -> None:
        now = time.monotonic()
        expired = [k for k, v in self._store.items() if v < now]
        for k in expired:
            del self._store[k]

    def is_seen(self, nonce: str) -> bool:
        """Returns True if the nonce was already processed (replay detected)."""
        self._evict_expired()
        return nonce in self._store

    def mark(self, nonce: str) -> None:
        """Mark the nonce as processed."""
        self._store[nonce] = time.monotonic() + self._ttl

    def check_and_mark(self, nonce: str) -> bool:
        """
        Atomically check and mark.
        Returns True if the nonce is NEW (valid), False if it is a replay.
        """
        if self.is_seen(nonce):
            return False
        self.mark(nonce)
        return True


# Singleton shared across the application
nonce_store = NonceStore()
