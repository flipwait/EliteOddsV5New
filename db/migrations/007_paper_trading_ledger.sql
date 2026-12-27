-- EliteOdds V5.8.0: durable, user-scoped paper trading ledger.
-- This table stores simulated tickets only. It does not submit exchange orders.
CREATE TABLE IF NOT EXISTS paper_trade_records (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES eo_users(id) ON DELETE CASCADE,
  sport TEXT NOT NULL CHECK (sport IN ('nba','nfl','nhl','cbb','cfb')),
  event_id TEXT,
  event_label TEXT NOT NULL,
  market_type TEXT NOT NULL CHECK (market_type IN ('moneyline','spread','total','player_prop','event_contract','other')),
  selection TEXT NOT NULL,
  venue TEXT NOT NULL CHECK (venue IN ('sportsbook','polymarket_us','kalshi','manual')),
  model_probability NUMERIC(8,6) NOT NULL CHECK (model_probability > 0 AND model_probability < 1),
  market_probability NUMERIC(8,6) NOT NULL CHECK (market_probability > 0 AND market_probability < 1),
  decimal_odds NUMERIC(10,5) NOT NULL CHECK (decimal_odds > 1 AND decimal_odds <= 100),
  edge_pp NUMERIC(9,3) NOT NULL,
  expected_value_pct NUMERIC(9,3) NOT NULL,
  stake_usd NUMERIC(12,2) NOT NULL CHECK (stake_usd >= 1 AND stake_usd <= 500),
  potential_payout_usd NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','settled')),
  outcome TEXT CHECK (outcome IS NULL OR outcome IN ('win','loss','push')),
  payout_usd NUMERIC(12,2),
  pnl_usd NUMERIC(12,2),
  data_quality TEXT NOT NULL DEFAULT 'unverified' CHECK (data_quality IN ('verified','partial','unverified')),
  source TEXT NOT NULL DEFAULT 'operator-entered test',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ,
  CHECK ((status='open' AND outcome IS NULL AND settled_at IS NULL) OR (status='settled' AND outcome IS NOT NULL AND settled_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS paper_trade_records_user_created_idx ON paper_trade_records(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS paper_trade_records_user_status_idx ON paper_trade_records(user_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS paper_trade_records_sport_created_idx ON paper_trade_records(sport,created_at DESC);
