-- Multi-user account and exchange-connection foundation.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS eo_users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 disabled_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS user_sessions (
 id BIGSERIAL PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES eo_users(id) ON DELETE CASCADE,
 token_hash TEXT NOT NULL UNIQUE,
 expires_at TIMESTAMPTZ NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS user_sessions_expiry_idx ON user_sessions(expires_at);
CREATE TABLE IF NOT EXISTS exchange_connections (
 user_id UUID NOT NULL REFERENCES eo_users(id) ON DELETE CASCADE,
 venue TEXT NOT NULL CHECK(venue IN ('polymarket_us','kalshi')),
 credential_ciphertext TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(user_id,venue)
);
CREATE TABLE IF NOT EXISTS user_execution_settings (
 user_id UUID PRIMARY KEY REFERENCES eo_users(id) ON DELETE CASCADE,
 mode TEXT NOT NULL DEFAULT 'paper' CHECK(mode IN ('paper','manual','automatic')),
 auto_enabled BOOLEAN NOT NULL DEFAULT FALSE,
 max_order_usd NUMERIC(12,2) NOT NULL DEFAULT 5 CHECK(max_order_usd>0),
 max_daily_usd NUMERIC(12,2) NOT NULL DEFAULT 25 CHECK(max_daily_usd>0),
 max_open_positions INTEGER NOT NULL DEFAULT 3 CHECK(max_open_positions>0),
 min_edge_pp NUMERIC(6,2) NOT NULL DEFAULT 5 CHECK(min_edge_pp>=0),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS user_execution_events (
 id BIGSERIAL PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES eo_users(id) ON DELETE CASCADE,
 venue TEXT NOT NULL,
 mode TEXT NOT NULL,
 status TEXT NOT NULL,
 opportunity_key TEXT,
 client_order_id TEXT,
 detail JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS user_execution_events_user_time_idx ON user_execution_events(user_id,created_at DESC);
