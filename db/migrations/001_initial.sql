-- EliteOdds 4.0 durable prediction and market history
CREATE TABLE IF NOT EXISTS prediction_records (
  id BIGSERIAL PRIMARY KEY,
  sport TEXT NOT NULL DEFAULT 'unknown',
  model_name TEXT NOT NULL,
  market_type TEXT NOT NULL DEFAULT 'unknown',
  event_id TEXT,
  subject TEXT,
  selection TEXT,
  input_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  prediction_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_probability DOUBLE PRECISION CHECK (model_probability IS NULL OR (model_probability >= 0 AND model_probability <= 1)),
  market_probability DOUBLE PRECISION CHECK (market_probability IS NULL OR (market_probability >= 0 AND market_probability <= 1)),
  projection DOUBLE PRECISION,
  line_value DOUBLE PRECISION,
  confidence DOUBLE PRECISION CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 100)),
  data_quality TEXT NOT NULL DEFAULT 'unverified',
  outcome BOOLEAN,
  actual_value DOUBLE PRECISION,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS prediction_records_generated_idx ON prediction_records (generated_at DESC);
CREATE INDEX IF NOT EXISTS prediction_records_sport_market_idx ON prediction_records (sport, market_type, generated_at DESC);
CREATE INDEX IF NOT EXISTS prediction_records_open_idx ON prediction_records (generated_at DESC) WHERE outcome IS NULL;

CREATE TABLE IF NOT EXISTS market_snapshots (
  id BIGSERIAL PRIMARY KEY,
  provider TEXT NOT NULL,
  market_id TEXT NOT NULL,
  sport TEXT,
  event_id TEXT,
  yes_price DOUBLE PRECISION,
  no_price DOUBLE PRECISION,
  best_bid DOUBLE PRECISION,
  best_ask DOUBLE PRECISION,
  volume DOUBLE PRECISION,
  liquidity DOUBLE PRECISION,
  source_timestamp TIMESTAMPTZ,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  raw_data JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS market_snapshots_market_time_idx ON market_snapshots (provider, market_id, captured_at DESC);
