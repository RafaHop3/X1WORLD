"""
X1WORLD — Combat Game Logic Driver
Implements tactical turn-based combat.
"""
from typing import Tuple, List
from backend.game.base import BaseGameDriver
from backend.game.state import CombatGameState, PlayerState, GameStatus

# ─── Game Constants ───────────────────────────────────────────────────────
MELEE_DAMAGE: int = 20
HEAL_AMOUNT: int = 30
FIREBALL_DAMAGE: int = 35
MAX_MOVE_STEPS: int = 3


class CombatDriver(BaseGameDriver):
    def init_game(self, room_id: str, player1: dict, player2: dict) -> CombatGameState:
        state = CombatGameState(room_id=room_id, game_id="combat")

        p1_id = player1["sub"]
        p2_id = player2["sub"]

        state.players[p1_id] = PlayerState(
            user_id=p1_id, username=player1["username"], x=0, y=0
        )
        state.players[p2_id] = PlayerState(
            user_id=p2_id, username=player2["username"], x=9, y=9
        )

        state.turn_order = [p1_id, p2_id]
        return state

    def process_action(
        self, state: CombatGameState, user_id: str, action_type: str, action_data: dict
    ) -> Tuple[bool, str, List[dict]]:
        
        # 1. Turn Validation
        if state.current_turn_player_id != user_id and action_type != "surrender":
            return False, "NOT_YOUR_TURN", []

        player = state.get_player(user_id)
        if not player or not player.is_alive:
            return False, "PLAYER_DEAD_OR_INVALID", []

        events: List[dict] = []

        # 2. Process Action
        if action_type == "move":
            target_x = action_data.get("position_x")
            target_y = action_data.get("position_y")

            if target_x is None or target_y is None:
                return False, "MISSING_COORDINATES", []

            if not (0 <= target_x < state.board_size_x and 0 <= target_y < state.board_size_y):
                # We use state.board_size_x because it's a CombatGameState
                return False, "OUT_OF_BOUNDS", []

            dist = max(abs(player.x - target_x), abs(player.y - target_y))
            if dist > MAX_MOVE_STEPS:
                return False, "MOVE_TOO_FAR", []

            opponent = state.get_opponent(user_id)
            if opponent and opponent.x == target_x and opponent.y == target_y:
                opponent.hp -= MELEE_DAMAGE
                events.append({
                    "event": "damage_dealt",
                    "attacker": player.username,
                    "target": opponent.username,
                    "damage": MELEE_DAMAGE,
                    "target_hp": opponent.hp,
                })

                if opponent.hp <= 0:
                    opponent.hp = 0
                    opponent.is_alive = False
                    state.status = GameStatus.FINISHED
                    state.winner_id = player.user_id
                    events.append({
                        "event": "match_finished",
                        "winner_id": state.winner_id,
                        "winner_username": player.username,
                        "reason": "hp_zero",
                    })
            else:
                player.x = target_x
                player.y = target_y
                events.append({
                    "event": "player_moved",
                    "username": player.username,
                    "x": player.x,
                    "y": player.y,
                    "user_id": user_id
                })

        elif action_type == "use_item":
            item_id = action_data.get("item_id")
            if item_id == "heal":
                player.hp = min(player.max_hp, player.hp + HEAL_AMOUNT)
                events.append({
                    "event": "healed",
                    "username": player.username,
                    "amount": HEAL_AMOUNT,
                    "current_hp": player.hp,
                })
            elif item_id == "fireball":
                opponent = state.get_opponent(user_id)
                if opponent:
                    opponent.hp -= FIREBALL_DAMAGE
                    events.append({
                        "event": "damage_dealt",
                        "attacker": player.username,
                        "target": opponent.username,
                        "damage": FIREBALL_DAMAGE,
                        "target_hp": opponent.hp,
                    })
                    if opponent.hp <= 0:
                        opponent.hp = 0
                        opponent.is_alive = False
                        state.status = GameStatus.FINISHED
                        state.winner_id = player.user_id
                        events.append({
                            "event": "match_finished",
                            "winner_id": state.winner_id,
                            "winner_username": player.username,
                            "reason": "hp_zero",
                        })
            else:
                return False, "INVALID_ITEM", []

        elif action_type == "surrender":
            player.is_alive = False
            state.status = GameStatus.FINISHED
            opponent = state.get_opponent(user_id)
            if opponent:
                state.winner_id = opponent.user_id
                events.append({
                    "event": "match_finished",
                    "winner_id": state.winner_id,
                    "winner_username": opponent.username,
                    "reason": "surrender",
                })

        else:
            return False, "UNKNOWN_ACTION", []

        # 3. End Turn
        if state.status == GameStatus.ACTIVE:
            state.switch_turn()
            events.append({
                "event": "turn_changed",
                "current_turn_player_id": state.current_turn_player_id,
                "next_turn_index": state.current_turn_index
            })

        return True, "", events
