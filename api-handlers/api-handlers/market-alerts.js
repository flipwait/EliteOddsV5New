'use strict';
const { query } = require('../lib/db');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, error: 'Use GET.' }); }
  try {
    const result = await query(`WITH ranked AS (
      SELECT provider, market_id, sport, event_id, yes_price, volume, liquidity, captured_at,
        ROW_NUMBER() OVER (PARTITION BY provider, market_id ORDER BY captured_at DESC) AS rn
      FROM market_snapshots WHERE captured_at > NOW() - INTERVAL '48 hours'
    ), latest AS (SELECT * FROM ranked WHERE rn = 1), prior AS (
      SELECT DISTINCT ON (provider, market_id) provider, market_id, yes_price, captured_at
      FROM market_snapshots WHERE captured_at > NOW() - INTERVAL '48 hours'
      ORDER BY provider, market_id, captured_at ASC
    )
    SELECT l.provider, l.market_id AS "marketId", l.sport, l.event_id AS "eventId",
      p.yes_price AS "priorPrice", l.yes_price AS "currentPrice", l.volume, l.liquidity,
      p.captured_at AS "priorAt", l.captured_at AS "currentAt"
    FROM latest l JOIN prior p USING (provider, market_id)
    WHERE l.rn = 1 AND l.yes_price IS NOT NULL AND p.yes_price IS NOT NULL
      AND ABS(l.yes_price - p.yes_price) >= 0.03
    ORDER BY ABS(l.yes_price - p.yes_price) DESC LIMIT 50`);
    const alerts = result.rows.map(r => ({ ...r, change: Number((Number(r.currentPrice) - Number(r.priorPrice)).toFixed(4)), direction: Number(r.currentPrice) > Number(r.priorPrice) ? 'UP' : 'DOWN' }));
    return res.status(200).json({ ok: true, alerts, note: 'Alerts compare oldest and newest stored snapshots within 48 hours; they are not proof of unusual trading.' });
  } catch (_) { return res.status(503).json({ ok: false, error: 'Market alerts require a configured database, migration 001 and stored market snapshots.' }); }
};
