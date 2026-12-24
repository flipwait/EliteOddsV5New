-- EliteOdds V5.2: per-user execution preferences and auditable order lifecycle.
-- This migration does NOT enable live trading. auto_enabled is forced false and kill_switch true.
ALTER TABLE user_execution_settings
  ADD COLUMN IF NOT EXISTS kill_switch BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS allowed_grades TEXT[] NOT NULL DEFAULT ARRAY['A / ELITE'];
ALTER TABLE user_execution_settings ALTER COLUMN auto_enabled SET DEFAULT FALSE;
UPDATE user_execution_settings SET auto_enabled=FALSE, mode='paper';

CREATE TABLE IF NOT EXISTS execution_order_log (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES eo_users(id) ON DELETE CASCADE,
  venue TEXT NOT NULL CHECK (venue IN ('polymarket_us','kalshi')),
  opportunity_id BIGINT REFERENCES elite_opportunities(id) ON DELETE SET NULL,
  client_order_id TEXT NOT NULL,
  exchange_order_id TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('paper','manual','live')),
  status TEXT NOT NULL CHECK (status IN ('queued','blocked','submitted','open','partial','filled','cancelled','rejected','failed','paper_filled')),
  side TEXT,
  limit_price NUMERIC(8,5),
  quantity NUMERIC(16,6),
  requested_usd NUMERIC(12,2),
  filled_quantity NUMERIC(16,6) NOT NULL DEFAULT 0,
  average_fill_price NUMERIC(8,5),
  fees_usd NUMERIC(12,2),
  request_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id,client_order_id)
);
CREATE INDEX IF NOT EXISTS execution_order_log_user_time_idx ON execution_order_log(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS execution_order_log_open_idx ON execution_order_log(user_id,status) WHERE status IN ('queued','submitted','open','partial');
