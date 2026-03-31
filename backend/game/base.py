"""
X1WORLD — Base Game Driver
Abstract base class definition for all game types.
"""
from abc import ABC, abstractmethod
from typing import Tuple, List
from backend.game.state import GameState

class BaseGameDriver(ABC):
    """
    Interface for a specific game logic driver.
    Each game (Combat, Cards, Flags PvP, etc.) must implement this class.
    """

    @abstractmethod
    def init_game(self, room_id: str, player1: dict, player2: dict) -> GameState:
        """Initializes the game state for the specific game type."""
        pass

    @abstractmethod
    def process_action(
        self, state: GameState, user_id: str, action_type: str, action_data: dict
    ) -> Tuple[bool, str, List[dict]]:
        """
        Process a user action and mutate the state.
        Returns: (success: bool, error_code: str, events_to_broadcast: List[dict])
        """
        pass
