"""
X1WORLD — Quiz PvP Logic Driver (Flags Edition)
Implements competitive geographical flag guessing.
"""
import random
from typing import Tuple, List, Optional, Dict
from backend.game.base import BaseGameDriver
from backend.game.state import GameState, PlayerState
from backend.database.client import get_supabase

class QuizRound(GameState):
    """Specific state for a quiz round."""
    country_name: str = ""
    flag_url: str = ""
    options: List[str] = []
    round_number: int = 1
    total_rounds: int = 10
    scores: Dict[str, int] = {} # user_id -> score
    answered_this_round: List[str] = []

class QuizDriver(BaseGameDriver):
    def init_game(self, room_id: str, player1: dict, player2: dict) -> QuizRound:
        db = get_supabase()
        
        # 1. Fetch 40 random countries to use for rounds and distractors
        res = db.table("countries").select("name, flag_url").limit(40).execute()
        all_countries = res.data
        random.shuffle(all_countries)
        
        # 2. Build 10 rounds
        rounds_data = []
        for i in range(10):
            correct = all_countries[i]
            # distratores: pega 3 de algum lugar que não o i
            distractors = [c["name"] for c in all_countries if c["name"] != correct["name"]]
            random.shuffle(distractors)
            options = distractors[:3] + [correct["name"]]
            random.shuffle(options)
            
            rounds_data.append({
                "name": correct["name"],
                "flag": correct["flag_url"],
                "options": options
            })

        # 3. Initialize State
        p1_id = player1["sub"]
        p2_id = player2["sub"]
        
        state = QuizRound(
            room_id=room_id, 
            game_id="quiz",
            country_name=rounds_data[0]["name"],
            flag_url=rounds_data[0]["flag"],
            options=rounds_data[0]["options"],
            scores={p1_id: 0, p2_id: 0}
        )
        
        state.players[p1_id] = PlayerState(user_id=p1_id, username=player1["username"], x=0, y=0)
        state.players[p2_id] = PlayerState(user_id=p2_id, username=player2["username"], x=0, y=0)
        
        # Save rounds data in status temporarily (as a list)
        state.status = "active"
        # We store rounds data to navigate later
        state.turn_order = [p1_id, p2_id]
        
        # Internal: we'll use a hack to store the rounds in the driver instance mapping or similar 
        # but for now, let's just make it simple.
        # Ideally state would be more robust.
        return state

    def process_action(self, state: QuizRound, user_id: str, action_type: str, action_data: dict) -> Tuple[bool, str, List[dict]]:
        if action_type != "guess":
            return False, "Ação inválida", []

        if user_id in state.answered_this_round:
            return False, "Você já respondeu esta rodada", []

        guess = action_data.get("name")
        is_correct = (guess == state.country_name)
        
        state.answered_this_round.append(user_id)
        events = []

        if is_correct:
            # First one to get it right wins the round's points
            # Or both can get points if they are fast? Let's say both can get.
            state.scores[user_id] += 10
            events.append({"event": "correct_answer", "user_id": user_id, "score": state.scores[user_id]})
        else:
            events.append({"event": "wrong_answer", "user_id": user_id})

        # Advance round if everyone answered
        if len(state.answered_this_round) >= 2:
            if state.round_number < state.total_rounds:
                state.round_number += 1
                state.answered_this_round = []
                
                # Sorteia nova bandeira (para simplificar o placeholder, vamos sortear de novo do DB)
                db = get_supabase()
                res = db.table("countries").select("name, flag_url").limit(4).execute()
                new_data = res.data
                correct = new_data[0]
                options = [c["name"] for c in new_data]
                random.shuffle(options)
                
                state.country_name = correct["name"]
                state.flag_url = correct["flag_url"]
                state.options = options
                
                events.append({
                    "event": "next_round", 
                    "round": state.round_number,
                    "flag_url": state.flag_url,
                    "options": state.options
                })
            else:
                state.status = "finished"
                # Winner is the one with more score
                s1 = state.scores[state.turn_order[0]]
                s2 = state.scores[state.turn_order[1]]
                winner = state.turn_order[0] if s1 > s2 else (state.turn_order[1] if s2 > s1 else None)
                
                events.append({"event": "game_over", "winner_id": winner})

        return True, "", events
