'use strict';

// Optional PostgreSQL persistence. Set DATABASE_URL to enable it.
// The module stays import-safe during builds and when no database is configured.
let pool = null;
let poolPromise = null;

function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    const { Pool } = require('pg');
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DB_POOL_MAX || 3),
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 5000,
      application_name: 'eliteodds-v4'
    });
    pool.on('error', (err) => console.error('[db] idle client error', err.message));
  }
  return pool;
}

async function query(text, params) {
  const p = getPool();
  if (!p) throw new Error('DATABASE_URL is not configured');
  return p.query(text, params || []);
}

async function health() {
  if (!process.env.DATABASE_URL) return { configured: false, connected: false };
  try {
    const result = await query('SELECT NOW() AS database_time');
    return { configured: true, connected: true, databaseTime: result.rows[0].database_time };
  } catch (err) {
    return { configured: true, connected: false, error: err.message };
  }
}

async function savePrediction(record) {
  const result = await query(
    `INSERT INTO prediction_records
      (sport, model_name, market_type, event_id, subject, selection, input_data, prediction_data,
       model_probability, market_probability, projection, line_value, confidence, data_quality, grade, stake_units, generated_at, record_origin, validation_eligible, source_metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,NOW(),$17,$18,$19::jsonb)
     RETURNING id, generated_at`,
    [
      record.sport || 'unknown', record.model || 'unknown', record.marketType || 'unknown',
      record.eventId || null, record.subject || null, record.selection || null,
      JSON.stringify(record.input || {}), JSON.stringify(record.prediction || {}),
      numberOrNull(record.modelProbability), numberOrNull(record.marketProbability),
      numberOrNull(record.projection), numberOrNull(record.line),
      numberOrNull(record.confidence), record.dataQuality || 'unverified', record.grade || null, numberOrNull(record.stakeUnits),
      record.recordOrigin || 'manual', !!record.validationEligible, JSON.stringify(record.sourceMetadata || {})
    ]
  );
  return result.rows[0];
}

function numberOrNull(v) {
  const n = Number(v);
  return v == null || v === '' || !Number.isFinite(n) ? null : n;
}

module.exports = { getPool, query, health, savePrediction };
