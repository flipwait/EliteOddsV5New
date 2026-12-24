'use strict';
const { health, query } = require('../lib/db');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, error: 'Use GET.' }); }
  const database = await health();
  let snapshots = null;
  if (database.connected) {
    try {
      const r = await query(`SELECT COUNT(*)::int AS total, MAX(captured_at) AS latest_snapshot,
        COUNT(*) FILTER (WHERE captured_at < NOW() - INTERVAL '30 minutes')::int AS older_than_30m
        FROM market_snapshots`);
      snapshots = r.rows[0];
    } catch (_) { snapshots = { error: 'Snapshot table unavailable; apply migrations.' }; }
  }
  return res.status(200).json({ ok: true, checkedAt: new Date().toISOString(), database,
    feeds: { injuryFeedConfigured: Boolean(process.env.ELITEODDS_INJURY_FEED_URL), sportsDataKeyConfigured: Boolean(process.env.SPORTSDATAIO_API_KEY), marketSnapshots: snapshots },
    warnings: [!database.connected ? 'Durable storage is not connected.' : null, !process.env.ELITEODDS_INJURY_FEED_URL ? 'No licensed injury feed is configured.' : null].filter(Boolean) });
};
