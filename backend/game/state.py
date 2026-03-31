"""
X1WORLD — Game State
Data structures representing the authoritative state of a turn-based match.
"""
from enum import Enum
from typing import Dict, List, Optional, Any

from pydantic import BaseModel


class GameStatus(str, Enum):
    """Enum de status do jogo — evita strings mágicas espalhadas pelo código."""
    ACTIVE = "active"
    FINISHED = "finished"


class PlayerState(BaseModel):
    user_id: str
    username: str
    hp: int = 100
    max_hp: int = 100
    x: int
    y: int
    is_alive: bool = True


class GameState(BaseModel):
    """Base Game State containing generic fields common to all game types."""
    room_id: str
    game_id: str = "base"  # Reference which driver to use
    
    # List of players (usually 2)
    players: Dict[str, PlayerState] = {}

    # Order of play mapping: index -> user_id
    turn_order: List[str] = []
    current_turn_index: int = 0

    status: GameStatus = GameStatus.ACTIVE
    winner_id: Optional[str] = None

    @property
    def current_turn_player_id(self) -> str:
        if not self.turn_order:
            return ""
        return self.turn_order[self.current_turn_index]

    def switch_turn(self):
        self.current_turn_index = (self.current_turn_index + 1) % len(self.turn_order)

    def get_player(self, user_id: str) -> Optional[PlayerState]:
        return self.players.get(user_id)

    def get_opponent(self, user_id: str) -> Optional[PlayerState]:
        for uid, p in self.players.items():
            if uid != user_id and p.is_alive:
                return p
        return None


class CombatGameState(GameState):
    """Specific state for the Combat game (turn-based tactical)."""
    game_id: str = "combat"
    board_size_x: int = 10
    board_size_y: int = 10
