"""
X1WORLD — WebSocket Game Router (Turn-Based / Slow Games)
Protocol: WebSocket. Server is the absolute authority.

Security layers applied per message:
  1. JWT validated at handshake (in manager.connect)
  2. Pydantic validates the payload schema strictly (Anti-Injection)
  3. Nonce checked for Anti-Replay on critical actions
"""
import logging
import traceback
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from pydantic import BaseModel, Field, field_validator

from backend.ws.manager import ws_manager
from backend.security.nonce import nonce_store
from backend.game.engine import engine
from backend.matchmaking.router import resolve_match
from backend.database.client import get_supabase

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket-game"])


# ─── Message Schemas (Pydantic — strict validation) ──────────────────────────

class GameAction(BaseModel):
    """
    Schema for every message the client sends through the WebSocket.
    If any field doesn't match, the message is rejected immediately.
    """
    action_type: Literal["move", "use_item", "chat", "ping", "surrender"]
    nonce: str = Field(..., min_length=8, max_length=64)
    timestamp: int = Field(..., gt=0)          # Unix epoch ms from client

    # Optional fields (validated only when present)
    position_x: int | None = Field(default=None, ge=0, le=9999)
    position_y: int | None = Field(default=None, ge=0, le=9999)
    item_id:    str | None = Field(default=None, max_length=64)
    chat_text:  str | None = Field(default=None, max_length=256)

    @field_validator("nonce")
    @classmethod
    def nonce_alphanumeric(cls, v: str) -> str:
        if not v.replace("-", "").replace("_", "").isalnum():
            raise ValueError("Nonce must be alphanumeric (hyphens and underscores allowed).")
        return v

    @field_validator("timestamp")
    @classmethod
    def timestamp_not_too_old(cls, v: int) -> int:
        """Reject messages older than 30 seconds (additional anti-replay layer)."""
        now_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
        if abs(now_ms - v) > 30_000:
            raise ValueError("Message timestamp is too old or too far in the future.")
        return v


CRITICAL_ACTIONS = {"move", "use_item", "surrender"}


# ─── WebSocket Endpoint ───────────────────────────────────────────────────────

@router.websocket("/ws/game/{room_id}")
async def game_ws(
    websocket: WebSocket,
    room_id: str,
    token: str = Query(..., description="JWT access token"),
):
    """
    Turn-based game WebSocket.
    - JWT is validated once at handshake.
    - Every received message is validated via Pydantic GameAction schema.
    - Critical actions are additionally checked for nonce replay.
    """
    try:
        user = await ws_manager.connect(websocket, room_id, token)
    except Exception:
        return  # connect() already closed the socket with 4401

    username: str = user.get("username", "unknown")

    # Notify others in the room that this player joined
    await ws_manager.broadcast(
        room_id,
        {"event": "player_joined", "username": username},
        exclude=websocket,
    )

    # If room is full, start the game
    logger.info("[WS] Player %s joined room %s (size=%d)", username, room_id, ws_manager.room_size(room_id))
    if ws_manager.room_size(room_id) == 2:
        # ws_manager.rooms contém um Set[WebSocket]; converter para lista para indexar
        players = [ws_manager.get_user(ws) for ws in list(ws_manager.rooms.get(room_id, set()))]
        if len(players) == 2 and players[0] and players[1]:
            try:
                # Buscar o tipo de jogo no banco para saber qual driver usar
                db = get_supabase()
                match_res = db.table("matches").select("match_type").eq("room_id", room_id).execute()
                game_id = match_res.data[0]["match_type"] if match_res.data else "combat"
                
                state = engine.init_game(room_id, game_id, players[0], players[1])
                if not state:
                    raise Exception(f"Game driver '{game_id}' failed to initialize")

                logger.info("[WS] Game '%s' initialized for room %s", game_id, room_id)
                await ws_manager.broadcast(room_id, {
                    "event": "game_started",
                    "state": state.model_dump(),
                })
            except Exception:
                logger.exception("[WS] Failed to initialize game for room %s", room_id)

    try:
        while True:
            raw = await websocket.receive_json()

            # ── Strict schema validation (Anti-Injection) ─────────────────
            try:
                action = GameAction.model_validate(raw)
            except Exception as validation_err:
                await ws_manager.send_personal(websocket, {
                    "event": "error",
                    "code": "INVALID_PAYLOAD",
                    "detail": str(validation_err),
                })
                continue

            # ── Nonce check for critical actions (Anti-Replay) ────────────
            if action.action_type in CRITICAL_ACTIONS:
                if not nonce_store.check_and_mark(action.nonce):
                    await ws_manager.send_personal(websocket, {
                        "event": "error",
                        "code": "REPLAY_DETECTED",
                        "detail": f"Nonce '{action.nonce}' already processed.",
                    })
                    continue

            # ── Handle ping ───────────────────────────────────────────────
            if action.action_type == "ping":
                await ws_manager.send_personal(websocket, {"event": "pong"})
                continue

            # ── Broadcast validated action to room ────────────────────────
            success, err_code, events = engine.process_action(
                room_id=room_id,
                user_id=user["sub"],
                action_type=action.action_type,
                action_data=action.model_dump(exclude_none=True),
            )

            if not success:
                await ws_manager.send_personal(websocket, {
                    "event": "error",
                    "code": err_code,
                })
                continue

            # Broadcast the authoritative events
            for evt in events:
                await ws_manager.broadcast(room_id, evt)
                if evt.get("event") == "match_finished":
                    await resolve_match(room_id, evt.get("winner_id"))
                    engine.remove_game(room_id)

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, room_id)
        await ws_manager.broadcast(
            room_id,
            {"event": "player_left", "username": username},
        )
