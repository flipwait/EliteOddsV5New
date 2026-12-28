'use strict';

const { query } = require('../lib/db');

const SPORTS = {
  nba: 'basketball_nba',
  nfl: 'americanfootball_nfl',
  nhl: 'icehockey_nhl',
  cbb: 'basketball_ncaab',
  cfb: 'americanfootball_ncaaf'
};
const MARKETS = ['h2h', 'spreads', 'totals'];
const API_BASE = 'https://api.the-odds-api.com/v4';

function impliedProbability(americanOdds) {
  const odds = Number(americanOdds);
  if (!Number.isFinite(odds) || odds === 0) return null;
  return odds > 0 ? 100 / (odds + 100) : Math.abs(odds) / (Math.abs(odds) + 100);
}
function safeIso(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
function makeRows(sport, sportKey, events, capturedAt) {
  const rows = [];
  for (const event of (Array.isArray(events) ? events : [])) {
    for (const bookmaker of (event.bookmakers || [])) {
      for (const market of (bookmaker.markets || [])) {
        for (const outcome of (market.outcomes || [])) {
          const p = impliedProbability(outcome.price);
          if (p == null) continue;
          const point = outcome.point == null ? null : Number(outcome.point);
          const marketId = [
            event.id, bookmaker.key, market.key, outcome.name,
            point == null ? '' : String(point)
          ].join(':');
          rows.push({
            provider: 'the-odds-api',
            marketId,
            sport,
            eventId: event.id || null,
            yesPrice: p,
            noPrice: 1 - p,
            sourceTimestamp: safeIso(bookmaker.last_update),
            capturedAt,
            rawData: {
              sportKey, sportTitle: event.sport_title || null,
              event: { homeTeam: event.home_team || null, awayTeam: event.away_team || null, commenceTime: event.commence_time || null },
              bookmaker: { key: bookmaker.key, title: bookmaker.title || bookmaker.key },
              market: market.key,
              outcome: { name: outcome.name, americanOdds: outcome.price, point },
              probabilityMeaning: 'raw implied probability; bookmaker margin/vig has not been removed'
            }
          });
        }
      }
    }
  }
  return rows;
}

async function fetchSportOdds(apiKey, sport, sportKey) {
  const url = new URL(`${API_BASE}/sports/${sportKey}/odds`);
  url.searchParams.set('regions', 'us');
  url.searchParams.set('markets', MARKETS.join(','));
  url.searchParams.set('oddsFormat', 'american');
  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json', 'x-api-key': apiKey },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const error = new Error(`The Odds API returned HTTP ${response.status} for ${sport.toUpperCase()}.`);
    error.status = response.status;
    error.remaining = response.headers.get('x-requests-remaining');
    throw error;
  }
  return {
    events: await response.json(),
    remaining: response.headers.get('x-requests-remaining'),
    used: response.headers.get('x-requests-used'),
    lastCost: response.headers.get('x-requests-last')
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'GET') {
    try {
      const result = await query(
        `SELECT sport, provider, COUNT(*)::int AS snapshots,
          MAX(captured_at) AS latest_captured_at,
          MAX(source_timestamp) AS latest_source_timestamp,
          COUNT(DISTINCT event_id)::int AS events
         FROM market_snapshots
         WHERE provider = 'the-odds-api'
         GROUP BY sport, provider
         ORDER BY sport`
      );
      return res.status(200).json({
        ok: true, service: 'eliteodds-market-snapshot-store',
        sports: result.rows,
        totalSnapshots: result.rows.reduce((sum, row) => sum + Number(row.snapshots || 0), 0),
        note: 'Stored odds are historical snapshots. Implied probabilities include bookmaker vig unless separately de-vigged.'
      });
    } catch (error) {
      return res.status(503).json({ ok: false, error: 'Snapshot status unavailable. Confirm DATABASE_URL and migrations 001–003.' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Use GET for status or authenticated POST to capture odds.' });
  }

  const adminKey = process.env.ELITEODDS_ADMIN_KEY;
  if (!adminKey || req.headers['x-admin-key'] !== adminKey) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Configure ELITEODDS_ADMIN_KEY and send it in the x-admin-key header.' });
  }
  const apiKey = process.env.THE_ODDS_API_KEY || process.env.ODDS_API_KEY;
  if (!apiKey) return res.status(503).json({ ok: false, error: 'THE_ODDS_API_KEY or ODDS_API_KEY is not configured.' });

  const requested = String((req.body && req.body.sport) || 'all').toLowerCase();
  const selected = requested === 'all' ? Object.entries(SPORTS) :
    Object.entries(SPORTS).filter(([sport]) => sport === requested);
  if (!selected.length) return res.status(400).json({ ok: false, error: 'sport must be all, nba, nfl, nhl, cbb, or cfb.' });

  const capturedAt = new Date().toISOString();
  const summaries = [];
  let totalRows = 0;
  for (const [sport, sportKey] of selected) {
    try {
      const result = await fetchSportOdds(apiKey, sport, sportKey);
      const rows = makeRows(sport, sportKey, result.events, capturedAt);
      // Insert in bounded batches to stay below PostgreSQL parameter limits.
      for (let offset = 0; offset < rows.length; offset += 500) {
        const batch = rows.slice(offset, offset + 500);
        const values = [];
        const params = [];
        for (const row of batch) {
          const base = params.length;
          params.push(row.provider, row.marketId, row.sport, row.eventId, row.yesPrice,
            row.noPrice, row.sourceTimestamp, row.capturedAt, JSON.stringify(row.rawData));
          values.push(`($${base+1},$${base+2},$${base+3},$${base+4},$${base+5},$${base+6},$${base+7},$${base+8},$${base+9}::jsonb)`);
        }
        await query(
          `INSERT INTO market_snapshots
            (provider,market_id,sport,event_id,yes_price,no_price,source_timestamp,captured_at,raw_data)
           VALUES ${values.join(',')}`,
          params
        );
      }
      totalRows += rows.length;
      summaries.push({
        sport, sportKey, ok: true, events: Array.isArray(result.events) ? result.events.length : 0,
        snapshotsSaved: rows.length, requestsRemaining: result.remaining,
        requestsUsed: result.used, requestCost: result.lastCost
      });
    } catch (error) {
      summaries.push({ sport, sportKey, ok: false, error: error.message, requestsRemaining: error.remaining || null });
    }
  }
  const failed = summaries.filter(item => !item.ok).length;
  return res.status(failed === summaries.length ? 502 : 200).json({
    ok: failed === 0, partial: failed > 0 && failed < summaries.length,
    capturedAt, provider: 'The Odds API', marketsRequested: MARKETS,
    snapshotsSaved: totalRows, results: summaries,
    note: 'Raw implied probabilities include vig; this endpoint records prices only and does not create picks or betting recommendations.'
  });
};
