'use strict';

const { query } = require('../lib/db');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Use GET to retrieve saved predictions.' });
  }
  try {
    const limit = Math.max(1, Math.min(200, Number(req.query && req.query.limit) || 50));
    const sport = String((req.query && req.query.sport) || '').toLowerCase();
    const status = String((req.query && req.query.status) || 'all').toLowerCase();
    const result = await query(
      `SELECT id, sport, model_name AS model, market_type AS "marketType", event_id AS "eventId",
        subject, selection, model_probability AS "modelProbability",
        market_probability AS "marketProbability", projection, line_value AS line,
        confidence, data_quality AS "dataQuality", record_origin AS "recordOrigin",
        validation_eligible AS "validationEligible", prediction_data AS prediction,
        generated_at AS "generatedAt", outcome, actual_value AS "actualValue", settled_at AS "settledAt"
       FROM prediction_records
       WHERE ($1 = '' OR sport = $1)
         AND ($2 = 'all' OR ($2 = 'open' AND outcome IS NULL) OR ($2 = 'settled' AND outcome IS NOT NULL))
       ORDER BY generated_at DESC LIMIT $3`,
      [sport, status, limit]
    );
    return res.status(200).json({ ok: true, count: result.rows.length, predictions: result.rows });
  } catch (err) {
    return res.status(503).json({ ok: false, error: 'Prediction history is unavailable. Configure and migrate PostgreSQL first.' });
  }
};
