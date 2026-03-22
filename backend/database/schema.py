"""
X1WORLD — Database Schema SQL
Run these statements in the Supabase SQL Editor to create the required tables.
"""

SCHEMA_SQL = """
-- ─── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username      TEXT UNIQUE NOT NULL,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Refresh Tokens ───────────────────────────────────────────────────────────
-- Stores active refresh tokens for rotation/revocation tracking.
CREATE TABLE IF NOT EXISTS refresh_tokens (
    jti        UUID PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-delete expired tokens (optional cleanup job)
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- ─── Matches ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS matches (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id     TEXT UNIQUE NOT NULL,
    player1_id  UUID REFERENCES users(id),
    player2_id  UUID REFERENCES users(id),
    match_type  TEXT NOT NULL DEFAULT 'turn',   -- 'turn' | 'rtc'
    status      TEXT NOT NULL DEFAULT 'waiting', -- 'waiting' | 'active' | 'finished' | 'desync'
    winner_id   UUID REFERENCES users(id),
    started_at  TIMESTAMPTZ,
    ended_at    TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Row Level Security ───────────────────────────────────────────────────────
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

-- Users can only read their own data
CREATE POLICY "users_self_read" ON users
    FOR SELECT USING (id::text = auth.uid()::text);
"""
