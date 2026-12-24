-- EliteOdds 4.2: injury history, alert audit and model version tracking
CREATE TABLE IF NOT EXISTS injury_snapshots (
  id BIGSERIAL PRIMARY KEY, sport TEXT NOT NULL, player_name TEXT NOT NULL, team TEXT,
  status TEXT NOT NULL DEFAULT 'Unknown', injury TEXT, expected_return TEXT,
  provider TEXT NOT NULL, provider_updated_at TIMESTAMPTZ, captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  raw_data JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS injury_snapshots_player_time_idx ON injury_snapshots (sport, player_name, captured_at DESC);
CREATE TABLE IF NOT EXISTS intelligence_alerts (
  id BIGSERIAL PRIMARY KEY, alert_type TEXT NOT NULL, sport TEXT, event_id TEXT, market_id TEXT,
  severity TEXT NOT NULL DEFAULT 'info', title TEXT NOT NULL, detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), acknowledged_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS intelligence_alerts_created_idx ON intelligence_alerts (created_at DESC);
CREATE TABLE IF NOT EXISTS model_versions (
  id BIGSERIAL PRIMARY KEY, sport TEXT NOT NULL, market_type TEXT NOT NULL, model_name TEXT NOT NULL,
  version TEXT NOT NULL, training_data_start DATE, training_data_end DATE, metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'experimental', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sport, market_type, model_name, version)
);
