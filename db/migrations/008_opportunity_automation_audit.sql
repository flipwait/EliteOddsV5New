-- V5.10.0: scan audit and paper-trade correction audit. Safe additive migration.
CREATE TABLE IF NOT EXISTS eo_scan_runs (
 id BIGSERIAL PRIMARY KEY,
 user_id UUID REFERENCES eo_users(id) ON DELETE SET NULL,
 mode TEXT NOT NULL DEFAULT 'manual' CHECK(mode IN ('manual','scheduled','continuous')),
 sports TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 events_checked INTEGER NOT NULL DEFAULT 0,
 opportunities_saved INTEGER NOT NULL DEFAULT 0,
 warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
 completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS eo_scan_runs_user_time_idx ON eo_scan_runs(user_id,completed_at DESC);
CREATE TABLE IF NOT EXISTS paper_trade_audit (
 id BIGSERIAL PRIMARY KEY,
 trade_id BIGINT NOT NULL REFERENCES paper_trade_records(id) ON DELETE CASCADE,
 user_id UUID NOT NULL REFERENCES eo_users(id) ON DELETE CASCADE,
 action TEXT NOT NULL CHECK(action IN ('created','settled','corrected')),
 previous_state JSONB,
 new_state JSONB NOT NULL,
 reason TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS paper_trade_audit_trade_time_idx ON paper_trade_audit(trade_id,created_at DESC);

CREATE TABLE IF NOT EXISTS eo_scan_preferences (
 user_id UUID PRIMARY KEY REFERENCES eo_users(id) ON DELETE CASCADE,
 mode TEXT NOT NULL DEFAULT 'manual' CHECK(mode IN ('manual','scheduled','continuous')),
 interval_minutes INTEGER NOT NULL DEFAULT 30 CHECK(interval_minutes IN (15,30,60)),
 enabled BOOLEAN NOT NULL DEFAULT FALSE,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE paper_trade_records
 ADD COLUMN IF NOT EXISTS event_start_at TIMESTAMPTZ,
 ADD COLUMN IF NOT EXISTS settlement_source TEXT,
 ADD COLUMN IF NOT EXISTS settlement_checked_at TIMESTAMPTZ;
