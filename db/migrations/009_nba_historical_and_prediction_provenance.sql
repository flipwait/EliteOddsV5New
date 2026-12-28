-- V5.18.0: auditable prediction origin and ESPN NBA historical game store.
ALTER TABLE prediction_records
  ADD COLUMN IF NOT EXISTS record_origin TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS validation_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS source_metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS prediction_records_validation_idx
  ON prediction_records (sport, market_type, model_name, generated_at DESC)
  WHERE validation_eligible = TRUE AND outcome IS NOT NULL;

CREATE TABLE IF NOT EXISTS historical_games (
  id BIGSERIAL PRIMARY KEY,
  sport TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'espn',
  event_id TEXT NOT NULL,
  event_date TIMESTAMPTZ NOT NULL,
  season TEXT,
  home_team TEXT NOT NULL,
  home_team_id TEXT,
  away_team TEXT NOT NULL,
  away_team_id TEXT,
  home_score INTEGER NOT NULL,
  away_score INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'STATUS_FINAL',
  neutral_site BOOLEAN,
  team_stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sport, provider, event_id),
  CHECK (home_score >= 0 AND away_score >= 0)
);
CREATE INDEX IF NOT EXISTS historical_games_sport_date_idx
  ON historical_games (sport, event_date DESC);
CREATE INDEX IF NOT EXISTS historical_games_home_team_idx
  ON historical_games (sport, home_team_id, event_date DESC);
CREATE INDEX IF NOT EXISTS historical_games_away_team_idx
  ON historical_games (sport, away_team_id, event_date DESC);
