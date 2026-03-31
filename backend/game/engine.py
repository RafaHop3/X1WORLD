"""
X1WORLD — Game Manager
Registers multiple game drivers and routes actions to the correct one.
"""
from typing import Dict, Tuple, List, Optional
import logging

from backend.game.state import GameState, GameStatus
from backend.game.logic import GAME_DRIVERS

logger = logging.getLogger(__name__)

class GameManager:
    def __init__(self):
        # room_id -> GameState
        self.active_games: Dict[str, GameState] = {}
        # Mapping for match_type -> Driver instance
        self.drivers = GAME_DRIVERS

    def init_game(self, room_id: str, game_id: str, player1: dict, player2: dict) -> Optional[GameState]:
        """
        Initializes a new game for a room using the specified driver.
        """
        driver = self.drivers.get(game_id)
        if not driver:
            logger.error("[GameManager] Driver not found for game_id: %s", game_id)
            return None

        try:
            state = driver.init_game(room_id, player1, player2)
            self.active_games[room_id] = state
            logger.info("[GameManager] Game %s initialized for room %s", game_id, room_id)
            return state
        except Exception:
            logger.exception("[GameManager] Failed to init game %s in room %s", game_id, room_id)
            return None

    def remove_game(self, room_id: str):
        self.active_games.pop(room_id, None)

    def process_action(
        self, room_id: str, user_id: str, action_type: str, action_data: dict
    ) -> Tuple[bool, str, List[dict]]:
        """
        Routes an action to the correct driver based on the active game state.
        """
        state = self.active_games.get(room_id)
        if not state:
            return False, "GAME_NOT_FOUND", []

        if state.status != GameStatus.ACTIVE:
            return False, "GAME_ALREADY_FINISHED", []

        # Find the driver for this state
        driver = self.drivers.get(state.game_id)
        if not driver:
            return False, "DRIVER_NOT_FOUND", []

        try:
            return driver.process_action(state, user_id, action_type, action_data)
        except Exception:
            logger.exception("[GameManager] Error processing action for room %s", room_id)
            return False, "INTERNAL_ERROR", []

# Singleton (replaces the old 'engine')
engine = GameManager()
