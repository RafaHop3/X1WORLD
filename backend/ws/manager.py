"""
X1WORLD — WebSocket Connection Manager
Handles JWT authentication at handshake time (not per-message).
Manages rooms: {room_id -> set[WebSocket]}.
"""
from typing import Dict, Set

from fastapi import WebSocket, WebSocketDisconnect, status
from jose import JWTError

from backend.auth.security import decode_token


class ConnectionManager:
    def __init__(self):
        # room_id -> set of active WebSocket connections
        self.rooms: Dict[str, Set[WebSocket]] = {}
        # Track authenticated user per connection
        self.user_map: Dict[WebSocket, dict] = {}

    async def authenticate(self, websocket: WebSocket, token: str) -> dict:
        """
        Validates the JWT token passed during the WebSocket handshake.
        Closes the connection with 4401 if the token is invalid.
        Returns the decoded payload on success.
        """
        try:
            payload = decode_token(token, expected_type="access")
            return payload
        except JWTError as exc:
            await websocket.close(code=4401, reason=str(exc))
            raise

    async def connect(self, websocket: WebSocket, room_id: str, token: str) -> dict:
        """Accept the WebSocket, validate JWT, and add to room."""
        await websocket.accept()
        payload = await self.authenticate(websocket, token)

        if room_id not in self.rooms:
            self.rooms[room_id] = set()
        self.rooms[room_id].add(websocket)
        self.user_map[websocket] = payload
        return payload

    def disconnect(self, websocket: WebSocket, room_id: str) -> None:
        if room_id in self.rooms:
            self.rooms[room_id].discard(websocket)
            if not self.rooms[room_id]:
                del self.rooms[room_id]
        self.user_map.pop(websocket, None)

    async def broadcast(self, room_id: str, message: dict, exclude: WebSocket | None = None) -> None:
        """Send a message to all clients in the room, optionally excluding the sender."""
        if room_id not in self.rooms:
            return
        dead: list[WebSocket] = []
        for ws in self.rooms[room_id]:
            if ws is exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, room_id)

    async def send_personal(self, websocket: WebSocket, message: dict) -> None:
        await websocket.send_json(message)

    def get_user(self, websocket: WebSocket) -> dict | None:
        return self.user_map.get(websocket)

    def room_size(self, room_id: str) -> int:
        return len(self.rooms.get(room_id, set()))


# Singleton
ws_manager = ConnectionManager()
