'use strict';

function normalizeRows(payload, sport) {
  const root = payload && (payload.data || payload.injuries || payload.players || payload);
  const groups = Array.isArray(root) ? root : Array.isArray(root && root[sport.toUpperCase()]) ? root[sport.toUpperCase()] : [];
  const rows = groups.flatMap(group => Array.isArray(group.injuries) ? group.injuries.map(item => ({ team: item.team || group.team || group.teamName, ...item })) : [group]);
  return rows.map(row => ({
    sport: sport.toUpperCase(),
    player: row.player || row.playerName || row.name || null,
    team: row.team || row.teamName || null,
    status: row.status || row.injuryStatus || row.returns || row.availability || 'Unknown',
    injury: row.injury || row.description || row.bodyPart || null,
    expectedReturn: row.expectedReturn || row.returnDate || row.returns || null,
    updatedAt: row.updatedAt || row.updated_at || row.lastUpdated || null,
    source: row.source || 'configured-provider'
  })).filter(x => x.player);
}

async function getInjuries(sport) {
  const base = process.env.ELITEODDS_INJURY_FEED_URL;
  if (!base) return { configured: false, available: false, injuries: [], message: 'Set ELITEODDS_INJURY_FEED_URL to connect a licensed injury-data provider.' };
  let url;
  try { url = new URL(base); } catch (_) { throw new Error('Injury feed URL is invalid.'); }
  if (url.protocol !== 'https:') throw new Error('Injury feed must use HTTPS.');
  url.searchParams.set('sport', sport.toUpperCase());
  const key = process.env.ELITEODDS_INJURY_FEED_TOKEN;
  const headers = { Accept: 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;
  const response = await fetch(url.toString(), { headers, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Injury provider returned HTTP ${response.status}.`);
  const payload = await response.json();
  const injuries = normalizeRows(payload, sport);
  let persistence = 'database_not_configured';
  if (process.env.DATABASE_URL && injuries.length) {
    try {
      const { query } = require('./db');
      await Promise.all(injuries.slice(0, 500).map(item => query(
        `INSERT INTO injury_snapshots (sport, player_name, team, status, injury, expected_return, provider, provider_updated_at, raw_data)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)`,
        [item.sport, item.player, item.team, item.status, item.injury, item.expectedReturn, item.source, item.updatedAt || null, JSON.stringify(item)]
      )));
      persistence = 'saved';
    } catch (_) { persistence = 'save_failed_or_migration_missing'; }
  }
  return { configured: true, available: true, fetchedAt: new Date().toISOString(), injuries, persistence, message: 'Provider data normalized; confirm the provider coverage and timestamps.' };
}
module.exports = { getInjuries, normalizeRows };
