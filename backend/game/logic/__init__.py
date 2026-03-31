from backend.game.logic.combat import CombatDriver
from backend.game.logic.quiz import QuizDriver

# Registry of available game drivers
GAME_DRIVERS = {
    "combat": CombatDriver(),
    "turn": CombatDriver(), # Backward compatibility
    "quiz": QuizDriver(),
    "rtc": None, # RTC doesn't use the turn-based engine, handled by Signaling
}
