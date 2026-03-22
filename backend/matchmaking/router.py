"""
X1WORLD — Matchmaking Router
Manages the player queue and pairing logic.

POST   /matchmaking/queue   — join the queue
GET    /matchmaking/status  — check if paired (returns room_id when ready)
DELETE /matchmaking/queue   — leave the queue
"""
import uuid
from datetime import datetime, timezone
from typing import Dict, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.auth.dependencies import get_current_user
from backend.database.client import get_supabase

router = APIRouter(prefix="/matchmaking", tags=["matchmaking"])

# In-memory queue: user_id -> {username, joined_at, room_id (once paired)}
_queue: Dict[str, dict] = {}


class QueueStatus(BaseModel):
    in_queue: bool
    paired: bool
    room_id: Optional[str] = None
    opponent: Optional[str] = None


class QueueJoinRequest(BaseModel):
    match_type: str = "turn"   # 'turn' (WebSocket) | 'rtc' (WebRTC P2P)


# ──────────────────────────────────────────────────────────────────────────────
# JOIN QUEUE
# ──────────────────────────────────────────────────────────────────────────────
@router.post("/queue", response_model=QueueStatus)
async def join_queue(
    body: QueueJoinRequest,
    current_user: dict = Depends(get_current_user),
):
    user_id: str = current_user["sub"]
    username: str = current_user["username"]

    # Already in queue
    if user_id in _queue:
        entry = _queue[user_id]
        return QueueStatus(
            in_queue=True,
            paired=entry.get("room_id") is not None,
            room_id=entry.get("room_id"),
            opponent=entry.get("opponent"),
        )

    # Try to find a waiting opponent (same match_type, not self)
    opponent_id: Optional[str] = next(
        (
            uid for uid, info in _queue.items()
            if uid != user_id
            and info.get("match_type") == body.match_type
            and info.get("room_id") is None   # not yet paired
        ),
        None,
    )

    if opponent_id:
        # Pair immediately
        room_id = str(uuid.uuid4())
        opponent_username = _queue[opponent_id]["username"]

        _queue[user_id] = {
            "username": username,
            "match_type": body.match_type,
            "room_id": room_id,
            "opponent": opponent_username,
        }
        _queue[opponent_id]["room_id"] = room_id
        _queue[opponent_id]["opponent"] = username

        # Persist match in DB
        db = get_supabase()
        db.table("matches").insert({
            "room_id": room_id,
            "player1_id": opponent_id,
            "player2_id": user_id,
            "match_type": body.match_type,
            "status": "active",
            "started_at": datetime.now(timezone.utc).isoformat(),
        }).execute()

        return QueueStatus(
            in_queue=True,
            paired=True,
            room_id=room_id,
            opponent=opponent_username,
        )

    # No opponent yet — join queue
    _queue[user_id] = {
        "username": username,
        "match_type": body.match_type,
        "room_id": None,
        "opponent": None,
    }
    return QueueStatus(in_queue=True, paired=False)


# ──────────────────────────────────────────────────────────────────────────────
# STATUS
# ──────────────────────────────────────────────────────────────────────────────
@router.get("/status", response_model=QueueStatus)
async def queue_status(current_user: dict = Depends(get_current_user)):
    user_id: str = current_user["sub"]

    if user_id not in _queue:
        return QueueStatus(in_queue=False, paired=False)

    entry = _queue[user_id]
    return QueueStatus(
        in_queue=True,
        paired=entry.get("room_id") is not None,
        room_id=entry.get("room_id"),
        opponent=entry.get("opponent"),
    )


# ──────────────────────────────────────────────────────────────────────────────
# LEAVE QUEUE
# ──────────────────────────────────────────────────────────────────────────────
@router.delete("/queue", status_code=204)
async def leave_queue(current_user: dict = Depends(get_current_user)):
    user_id: str = current_user["sub"]
    _queue.pop(user_id, None)
