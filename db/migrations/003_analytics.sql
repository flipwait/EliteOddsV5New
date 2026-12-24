-- EliteOdds 4.4: opportunity lifecycle, auditable market snapshots and performance metadata.
ALTER TABLE prediction_records
  ADD COLUMN IF NOT EXISTS grade TEXT CHECK (grade IS NULL OR grade IN ('A / ELITE','B / GOOD','REVIEW','NO BET')),
  ADD COLUMN IF NOT EXISTS closing_market_probability DOUBLE PRECISION CHECK (closing_market_probability IS NULL OR (closing_market_probability >= 0 AND closing_market_probability <= 1)),
  ADD COLUMN IF NOT EXISTS net_return_units DOUBLE PRECISION;

CREATE TABLE IF NOT EXISTS elite_opportunities (
  id BIGSERIAL PRIMARY KEY,
  opportunity_key TEXT NOT NULL UNIQUE,
  sport TEXT NOT NULL,
  market_type TEXT NOT NULL,
  event_id TEXT,
  event_name TEXT,
  subject TEXT,
  selection TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('A / ELITE','B / GOOD','REVIEW','NO BET')),
  score DOUBLE PRECISION CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  model_probability DOUBLE PRECISION CHECK (model_probability IS NULL OR (model_probability >= 0 AND model_probability <= 1)),
  market_probability DOUBLE PRECISION CHECK (market_probability IS NULL OR (market_probability >= 0 AND market_probability <= 1)),
  edge_pp DOUBLE PRECISION,
  market_price DOUBLE PRECISION,
  closing_market_probability DOUBLE PRECISION CHECK (closing_market_probability IS NULL OR (closing_market_probability >= 0 AND closing_market_probability <= 1)),
  smart_money TEXT NOT NULL DEFAULT 'NEUTRAL' CHECK (smart_money IN ('CONFIRMS','CONFLICTS','NEUTRAL')),
  data_quality TEXT NOT NULL DEFAULT 'unverified',
  source TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','review','no_bet','expired','settled','withdrawn')),
  outcome BOOLEAN,
  net_return_units DOUBLE PRECISION,
  explanation JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS elite_opportunities_feed_idx ON elite_opportunities(status, created_at DESC);
CREATE INDEX IF NOT EXISTS elite_opportunities_sport_idx ON elite_opportunities(sport, status, created_at DESC);

CREATE TABLE IF NOT EXISTS opportunity_history (
  id BIGSERIAL PRIMARY KEY,
  opportunity_id BIGINT NOT NULL REFERENCES elite_opportunities(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  previous_grade TEXT,
  new_grade TEXT,
  previous_price DOUBLE PRECISION,
  new_price DOUBLE PRECISION,
  previous_model_probability DOUBLE PRECISION,
  new_model_probability DOUBLE PRECISION,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS opportunity_history_opportunity_idx ON opportunity_history(opportunity_id, created_at DESC);

ALTER TABLE prediction_records
  ADD COLUMN IF NOT EXISTS stake_units DOUBLE PRECISION CHECK (stake_units IS NULL OR stake_units > 0);
ALTER TABLE elite_opportunities
  ADD COLUMN IF NOT EXISTS stake_units DOUBLE PRECISION CHECK (stake_units IS NULL OR stake_units > 0);
