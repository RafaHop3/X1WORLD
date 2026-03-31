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
        uid_str = str(uuid.uuid4())
        prefix = ""
        if body.match_type == "rtc": prefix = "rtc_"
        elif body.match_type == "quiz": prefix = "quiz_"
        
        room_id = f"{prefix}{uid_str}"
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

# ──────────────────────────────────────────────────────────────────────────────
# RESOLVE MATCH (Internal helper for Game Engine)
# ──────────────────────────────────────────────────────────────────────────────
async def resolve_match(room_id: str, winner_id: Optional[str]):
    """Update match in DB as finished and update player meta-game stats."""
    db = get_supabase()

    # 1. Update Match record
    res = db.table("matches").update({
        "status": "finished",
        "winner_id": winner_id,
        "ended_at": datetime.now(timezone.utc).isoformat()
    }).eq("room_id", room_id).execute()

    if not res.data:
        return

    match = res.data[0]
    p1_id = match["player1_id"]
    p2_id = match["player2_id"]

    # 2. Update Profiles (XP, Levels, Wins/Losses)
    def calculate_level(xp: int) -> int:
        return (xp // 1000) + 1

    players_to_update = [p1_id, p2_id]
    
    for uid in players_to_update:
        if not uid: continue
        
        # Get current profile
        prof_res = db.table("profiles").select("*").eq("user_id", uid).execute()
        if not prof_res.data:
            continue
            
        prof = prof_res.data[0]
        is_winner = (uid == winner_id)
        
        new_xp = prof["xp"] + (100 if is_winner else 30)
        new_level = calculate_level(new_xp)
        
        update_payload = {
            "xp": new_xp,
            "level": new_level,
            "wins": prof["wins"] + (1 if is_winner else 0),
            "losses": prof["losses"] + (0 if is_winner else 1),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        db.table("profiles").update(update_payload).eq("user_id", uid).execute()
