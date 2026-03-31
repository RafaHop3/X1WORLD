from fastapi import APIRouter, Depends, HTTPException
from typing import List, Dict, Any
from backend.auth.router import get_current_user
from backend.database.client import get_supabase

router = APIRouter(prefix="/meta", tags=["meta-game"])

@router.get("/history")
async def get_match_history(current_user: dict = Depends(get_current_user)):
    """Retrieve the match history (last 20 matches) for the logged-in user."""
    user_id = current_user["sub"]
    db = get_supabase()
    
    response = db.table("matches") \
        .select("*") \
        .or_(f"player1_id.eq.{user_id},player2_id.eq.{user_id}") \
        .order("created_at", desc=True) \
        .limit(20) \
        .execute()
        
    return {"history": response.data}

@router.get("/profile")
async def get_my_profile(current_user: dict = Depends(get_current_user)):
    """Retrieve the current user's profile stats (XP, Level, Wins, Losses)."""
    user_id = current_user["sub"]
    db = get_supabase()
    
    response = db.table("profiles").select("*").eq("user_id", user_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Profile not found.")
        
    return {"profile": response.data[0]}

@router.get("/leaderboard")
async def get_leaderboard():
    """Retrieve the global leaderboard from the profiles table, sorted by XP."""
    db = get_supabase()
    
    # We query the profiles table directly for efficiency
    response = db.table("profiles") \
        .select("user_id, username, xp, level, wins") \
        .order("xp", desc=True) \
        .limit(10) \
        .execute()
        
    return {"leaderboard": response.data}
