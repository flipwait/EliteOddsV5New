'use strict';

const { query } = require('../lib/db');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Use GET.' });
  }
  try {
    const sport = String((req.query && req.query.sport) || '').toLowerCase();
    const summary = await query(
      `WITH eligible AS (SELECT DISTINCT ON (sport, model_name, market_type, event_id) * FROM prediction_records WHERE record_origin='automated_scan' AND validation_eligible=TRUE AND event_id IS NOT NULL ORDER BY sport,model_name,market_type,event_id,generated_at ASC)
      SELECT COUNT(*)::int AS settled,
        COUNT(*) FILTER (WHERE outcome = TRUE)::int AS wins,
        COUNT(*) FILTER (WHERE outcome = FALSE)::int AS losses,
        AVG(CASE WHEN outcome IS NOT NULL AND model_probability IS NOT NULL
          THEN POWER(model_probability - CASE WHEN outcome THEN 1 ELSE 0 END, 2) END) AS brier_score,
        AVG(CASE WHEN outcome IS NOT NULL AND model_probability IS NOT NULL
          THEN CASE WHEN outcome THEN model_probability ELSE 1 - model_probability END END) AS avg_assigned_probability
       FROM eligible
       WHERE outcome IS NOT NULL AND ($1 = '' OR sport = $1)`,
      [sport]
    );
    const bySport = await query(
      `WITH eligible AS (SELECT DISTINCT ON (sport, model_name, market_type, event_id) * FROM prediction_records WHERE record_origin='automated_scan' AND validation_eligible=TRUE AND event_id IS NOT NULL ORDER BY sport,model_name,market_type,event_id,generated_at ASC)
      SELECT sport, market_type AS "marketType", COUNT(*)::int AS settled,
        COUNT(*) FILTER (WHERE outcome = TRUE)::int AS wins,
        AVG(CASE WHEN model_probability IS NOT NULL
          THEN POWER(model_probability - CASE WHEN outcome THEN 1 ELSE 0 END, 2) END) AS brier_score
       FROM eligible WHERE outcome IS NOT NULL
       GROUP BY sport, market_type ORDER BY sport, market_type`
    );
    const s = summary.rows[0];
    const decided = Number(s.wins || 0) + Number(s.losses || 0);
    return res.status(200).json({
      ok: true, sport: sport || 'all',
      analysisType: 'settled-record-performance-summary',
      walkForwardBacktest: false,
      historicalReplay: false,
      summary: { settled: s.settled, wins: s.wins, losses: s.losses,
        winRate: decided ? Number((Number(s.wins) / decided).toFixed(4)) : null,
        brierScore: s.brier_score == null ? null : Number(Number(s.brier_score).toFixed(4)),
        avgAssignedProbability: s.avg_assigned_probability == null ? null : Number(Number(s.avg_assigned_probability).toFixed(4)) },
      bySportAndMarket: bySport.rows,
      note: 'This endpoint summarizes only settled automated_scan prediction records explicitly marked validation_eligible. It does not replay historical games, reconstruct point-in-time features or odds, or run walk-forward testing. Do not describe these figures as a historical backtest or use them alone to unlock model grades.'
    });
  } catch (err) {
    return res.status(503).json({ ok: false, error: 'Backtesting requires a configured and migrated PostgreSQL database.' });
  }
};
