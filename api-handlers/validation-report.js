'use strict';

const { query } = require('../lib/db');

const MIN_VALIDATION_SAMPLE = 100;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Use GET.' });
  }
  try {
    const sport = String((req.query && req.query.sport) || '').toLowerCase();
    const result = await query(
      `WITH one_prediction_per_event AS (
         SELECT DISTINCT ON (sport, model_name, market_type, event_id) *
         FROM prediction_records
         WHERE record_origin = 'automated_scan' AND validation_eligible = TRUE
           AND event_id IS NOT NULL
         ORDER BY sport, model_name, market_type, event_id, generated_at ASC
       )
       SELECT sport, model_name AS "modelName", market_type AS "marketType",
        COUNT(*) FILTER (WHERE outcome IS NOT NULL AND model_probability IS NOT NULL)::int AS settled,
        COUNT(*) FILTER (WHERE outcome = TRUE AND model_probability IS NOT NULL)::int AS wins,
        COUNT(*) FILTER (WHERE outcome = FALSE AND model_probability IS NOT NULL)::int AS losses,
        AVG(POWER(model_probability - CASE WHEN outcome THEN 1.0 ELSE 0.0 END, 2)) FILTER
          (WHERE outcome IS NOT NULL AND model_probability IS NOT NULL) AS brier_score,
        AVG(model_probability) FILTER (WHERE outcome IS NOT NULL AND model_probability IS NOT NULL) AS mean_prediction,
        AVG(CASE WHEN outcome THEN 1.0 ELSE 0.0 END) FILTER
          (WHERE outcome IS NOT NULL AND model_probability IS NOT NULL) AS observed_rate,
        MIN(generated_at) FILTER (WHERE outcome IS NOT NULL AND model_probability IS NOT NULL) AS first_prediction,
        MAX(settled_at) FILTER (WHERE outcome IS NOT NULL AND model_probability IS NOT NULL) AS last_settlement
       FROM one_prediction_per_event
       WHERE outcome IS NOT NULL AND model_probability IS NOT NULL
         AND ($1 = '' OR LOWER(sport) = $1)
       GROUP BY sport, model_name, market_type
       ORDER BY sport, model_name, market_type`,
      [sport]
    );
    const models = result.rows.map(row => {
      const n = Number(row.settled || 0);
      return {
        ...row,
        settled: n,
        wins: Number(row.wins || 0),
        losses: Number(row.losses || 0),
        brierScore: row.brier_score == null ? null : Number(Number(row.brier_score).toFixed(5)),
        meanPrediction: row.mean_prediction == null ? null : Number(Number(row.mean_prediction).toFixed(4)),
        observedRate: row.observed_rate == null ? null : Number(Number(row.observed_rate).toFixed(4)),
        validationEligible: n >= MIN_VALIDATION_SAMPLE,
        validationStatus: n >= MIN_VALIDATION_SAMPLE ? 'ELIGIBLE_FOR_INDEPENDENT_REVIEW' : 'REVIEW_INSUFFICIENT_SAMPLE'
      };
    });
    return res.status(200).json({
      ok: true,
      sport: sport || 'all',
      minimumSettledPredictions: MIN_VALIDATION_SAMPLE,
      analysisType: 'settled-record-validation-screen',
      walkForwardBacktest: false,
      historicalReplay: false,
      validated: false,
      gradesUnlocked: false,
      models,
      note: 'This report summarizes settled prediction records already stored in the database. It is not a historical replay, point-in-time feature reconstruction, or walk-forward backtest. The 100-record threshold only makes a model eligible for independent review; it does not validate the model or unlock A/B grades. Only one earliest pregame automated_scan record per event is counted, and only when explicitly marked validation_eligible; manual records, post-start scans and unverified records are excluded. This remains a screening report, not independent validation.'
    });
  } catch (error) {
    return res.status(503).json({
      ok: false,
      error: 'Validation report requires the configured PostgreSQL prediction_records table.'
    });
  }
};
