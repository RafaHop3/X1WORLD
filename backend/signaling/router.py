"""
X1WORLD — WebRTC Signaling Server (P2P Matchmaker)
Protocol: WebRTC over WebSocket signaling.

This server is a PURE SIGNAL RELAY — it does NOT process game state.
It only forwards: offer, answer, ice-candidate between exactly 2 peers.

Security:
- JWT validated at handshake.
- If both peers report a DESYNC, the server invalidates the match in the DB.
- Signaling data is NOT logged to prevent data leakage.
"""
import json
from typing import Dict, Optional, Literal

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from pydantic import BaseModel, Field

from backend.auth.security import decode_token
from backend.database.client import get_supabase
from jose import JWTError

router = APIRouter(tags=["webrtc-signaling"])


class SignalMessage(BaseModel):
    """Strict schema for WebRTC signaling messages."""
    type: Literal["offer", "answer", "ice-candidate", "desync", "ready"]
    payload: dict | None = None  # SDP or ICE candidate payload
    proof: str | None = Field(default=None, max_length=512)  # desync proof hash


# room_id -> {player1_id: ws, player2_id: ws}
signal_rooms: Dict[str, Dict[str, WebSocket]] = {}
# room_id -> set of user_ids that reported desync
desync_reports: Dict[str, set] = {}


@router.websocket("/signal/{room_id}")
async def signaling_ws(
    websocket: WebSocket,
    room_id: str,
    token: str = Query(...),
):
    # ── JWT validation at handshake ───────────────────────────────────────────
    await websocket.accept()
    try:
        payload = decode_token(token, expected_type="access")
    except JWTError as exc:
        await websocket.close(code=4401, reason=str(exc))
        return

    user_id: str = payload["sub"]

    # ── Room capacity check (max 2 peers) ─────────────────────────────────────
    if room_id not in signal_rooms:
        signal_rooms[room_id] = {}
    room = signal_rooms[room_id]

    if len(room) >= 2 and user_id not in room:
        await websocket.close(code=4403, reason="Room is full.")
        return

    room[user_id] = websocket

    try:
        while True:
            raw = await websocket.receive_text()

            try:
                data = json.loads(raw)
                msg = SignalMessage.model_validate(data)
            except Exception as err:
                await websocket.send_json({"error": "INVALID_SIGNAL", "detail": str(err)})
                continue

            # ── DESYNC handling ───────────────────────────────────────────────
            if msg.type == "desync":
                if room_id not in desync_reports:
                    desync_reports[room_id] = set()
                desync_reports[room_id].add(user_id)

                # If both players report desync, invalidate the match
                if len(desync_reports[room_id]) >= 2:
                    db = get_supabase()
                    db.table("matches").update({"status": "desync"}).eq("room_id", room_id).execute()
                    # Notify both peers
                    for ws in room.values():
                        try:
                            await ws.send_json({"event": "match_invalidated", "reason": "desync"})
                        except Exception:
                            pass
                    break
                continue

            # ── Relay offer / answer / ice-candidate to the other peer ────────
            other_ws: Optional[WebSocket] = next(
                (ws for uid, ws in room.items() if uid != user_id), None
            )
            if other_ws:
                try:
                    await other_ws.send_json({"type": msg.type, "payload": msg.payload})
                except Exception:
                    pass

    except WebSocketDisconnect:
        pass
    finally:
        room.pop(user_id, None)
        if not room:
            signal_rooms.pop(room_id, None)
            desync_reports.pop(room_id, None)
