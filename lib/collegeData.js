'use strict';

// CollegeFootballData + CollegeBasketballData adapter.
// Secrets stay server-side. The in-memory cache limits repeated API calls per warm function.
const BASES = {
  cfb: 'https://api.collegefootballdata.com',
  cbb: 'https://api.collegebasketballdata.com'
};
const CACHE_TTL_MS = 20 * 60 * 1000;
const cache = globalThis.__eliteOddsCollegeDataCache || (globalThis.__eliteOddsCollegeDataCache = new Map());

function finiteNumber(value) {
  const n = Number(value);
  return value !== null && value !== '' && Number.isFinite(n) ? n : null;
}
function normalizeTeam(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function seasonDefault(sport) {
  const year = new Date().getUTCFullYear();
  // CBB season identifiers use the ending year (e.g. 2027 = 2026-27).
  return sport === 'cbb' ? (new Date().getUTCMonth() >= 6 ? year + 1 : year) : year;
}
function getApiKey(sport) {
  return sport === 'cbb'
    ? (process.env.CBBD_API_KEY || process.env.CFBD_API_KEY || '')
    : (process.env.CFBD_API_KEY || '');
}
async function fetchJson(url, key) {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + key },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const error = new Error('College data provider returned HTTP ' + response.status);
    error.status = response.status;
    throw error;
  }
  return response.json();
}
function extractGames(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.games)) return payload.games;
  if (payload && Array.isArray(payload.data)) return payload.data;
  return [];
}
function completedGame(game) {
  const home = finiteNumber(game.homePoints);
  const away = finiteNumber(game.awayPoints);
  if (home === null || away === null) return false;
  if (game.completed === false || game.completed === 0) return false;
  const status = String(game.status || game.gameStatus || '').toLowerCase();
  if (/scheduled|in.progress|pre.game|postponed|canceled/.test(status)) return false;
  return true;
}
function calculateTeamMetrics(games) {
  const ratings = new Map();
  const records = new Map();
  const sorted = games.filter(completedGame).slice().sort((a, b) =>
    new Date(a.startDate || a.startTime || a.date || 0) - new Date(b.startDate || b.startTime || b.date || 0)
  );
  const getRating = (name) => ratings.has(name) ? ratings.get(name) : 1500;
  const getRecord = (name) => {
    if (!records.has(name)) records.set(name, { team: name, games: 0, wins: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, marginSum: 0, rating: 1500 });
    return records.get(name);
  };
  for (const game of sorted) {
    const home = String(game.homeTeam || game.home || '').trim();
    const away = String(game.awayTeam || game.away || '').trim();
    const hp = finiteNumber(game.homePoints);
    const ap = finiteNumber(game.awayPoints);
    if (!home || !away || hp === null || ap === null) continue;
    const hr = getRating(home);
    const ar = getRating(away);
    const expectedHome = 1 / (1 + Math.pow(10, (ar - hr) / 400));
    const actualHome = hp > ap ? 1 : hp < ap ? 0 : 0.5;
    const margin = Math.abs(hp - ap);
    const mov = Math.log(margin + 1) * (2.2 / ((actualHome === 1 ? hr - ar : ar - hr) * 0.001 + 2.2));
    const change = 20 * mov * (actualHome - expectedHome);
    ratings.set(home, hr + change);
    ratings.set(away, ar - change);
    const h = getRecord(home), a = getRecord(away);
    h.games++; a.games++;
    h.pointsFor += hp; h.pointsAgainst += ap; h.marginSum += hp - ap;
    a.pointsFor += ap; a.pointsAgainst += hp; a.marginSum += ap - hp;
    if (hp > ap) { h.wins++; a.losses++; }
    else if (ap > hp) { a.wins++; h.losses++; }
  }
  const out = {};
  for (const [name, row] of records.entries()) {
    row.rating = Number(getRating(name).toFixed(2));
    row.winPct = row.games ? Number((row.wins / row.games).toFixed(4)) : null;
    row.avgPointsFor = row.games ? Number((row.pointsFor / row.games).toFixed(2)) : null;
    row.avgPointsAgainst = row.games ? Number((row.pointsAgainst / row.games).toFixed(2)) : null;
    row.avgMargin = row.games ? Number((row.marginSum / row.games).toFixed(2)) : null;
    out[normalizeTeam(name)] = row;
  }
  return out;
}
function toPublicGame(game) {
  return {
    id: game.id == null ? null : String(game.id),
    date: game.startDate || game.startTime || game.date || null,
    status: game.status || (completedGame(game) ? 'completed' : 'scheduled_or_unconfirmed'),
    homeTeam: game.homeTeam || game.home || null,
    awayTeam: game.awayTeam || game.away || null,
    homePoints: finiteNumber(game.homePoints),
    awayPoints: finiteNumber(game.awayPoints),
    completed: completedGame(game),
    neutralSite: Boolean(game.neutralSite)
  };
}
async function getCollegeSeason(sport, options) {
  const opts = options || {};
  if (!BASES[sport]) throw new Error('sport must be cbb or cfb');
  const season = Number(opts.season || seasonDefault(sport));
  if (!Number.isInteger(season) || season < 2000 || season > new Date().getUTCFullYear() + 1) {
    throw new Error('Invalid season.');
  }
  const classification = sport === 'cfb' ? String(opts.classification || 'fbs').toLowerCase() : '';
  if (sport === 'cfb' && !['fbs', 'fcs'].includes(classification)) throw new Error('classification must be fbs or fcs.');
  const cacheKey = [sport, season, classification].join(':');
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) return cached.value;
  const key = getApiKey(sport);
  if (!key) {
    const error = new Error(sport === 'cbb' ? 'Set CBBD_API_KEY or CFBD_API_KEY in Vercel.' : 'Set CFBD_API_KEY in Vercel.');
    error.status = 503;
    throw error;
  }
  const url = new URL(BASES[sport] + '/games');
  if (sport === 'cfb') {
    url.searchParams.set('year', String(season));
    url.searchParams.set('seasonType', 'both');
    url.searchParams.set('classification', classification);
  } else {
    url.searchParams.set('season', String(season));
  }
  const payload = await fetchJson(url.toString(), key);
  const games = extractGames(payload);
  if (!games.length && !Array.isArray(payload)) throw new Error('Unexpected college data response format.');
  const metrics = calculateTeamMetrics(games);
  let ratingSources = [];
  if (sport === 'cbb') {
    // Prefer the provider's published Elo and adjusted efficiency when available.
    // These are distinct from the fallback Elo calculated from the returned game sample.
    const [eloRows, efficiencyRows] = await Promise.all([
      fetchJson(BASES.cbb + '/ratings/elo?season=' + encodeURIComponent(season), key).catch(() => []),
      fetchJson(BASES.cbb + '/ratings/adjusted?season=' + encodeURIComponent(season), key).catch(() => [])
    ]);
    const eloList = Array.isArray(eloRows) ? eloRows : [];
    const efficiencyList = Array.isArray(efficiencyRows) ? efficiencyRows : [];
    for (const row of eloList) {
      const teamKey = normalizeTeam(row.team);
      if (!teamKey || !metrics[teamKey] || finiteNumber(row.elo) === null) continue;
      metrics[teamKey].rating = finiteNumber(row.elo);
      metrics[teamKey].ratingSource = 'provider_published_elo';
    }
    for (const row of efficiencyList) {
      const teamKey = normalizeTeam(row.team);
      if (!teamKey || !metrics[teamKey]) continue;
      metrics[teamKey].offensiveRating = finiteNumber(row.offensiveRating);
      metrics[teamKey].defensiveRating = finiteNumber(row.defensiveRating);
      metrics[teamKey].netRating = finiteNumber(row.netRating);
    }
    ratingSources = [
      { name: 'CollegeBasketballData Elo', endpoint: '/ratings/elo', rows: eloList.length },
      { name: 'CollegeBasketballData adjusted efficiency', endpoint: '/ratings/adjusted', rows: efficiencyList.length }
    ];
  } else {
    // CFBD game records include provider pregame Elo. Use the most recent value
    // observed for each team when available, preserving computed Elo as fallback.
    const datedGames = games.slice().sort((a, b) =>
      new Date(a.startDate || a.startTime || a.date || 0) - new Date(b.startDate || b.startTime || b.date || 0)
    );
    for (const game of datedGames) {
      const home = normalizeTeam(game.homeTeam || game.home);
      const away = normalizeTeam(game.awayTeam || game.away);
      const homeElo = finiteNumber(game.homePregameElo);
      const awayElo = finiteNumber(game.awayPregameElo);
      if (home && metrics[home] && homeElo !== null) {
        metrics[home].rating = homeElo;
        metrics[home].ratingSource = 'cfbd_pregame_elo';
      }
      if (away && metrics[away] && awayElo !== null) {
        metrics[away].rating = awayElo;
        metrics[away].ratingSource = 'cfbd_pregame_elo';
      }
    }
    ratingSources = [{ name: 'CollegeFootballData game pregame Elo', endpoint: '/games', rows: games.length }];
  }
  const normalizedGames = games.map(toPublicGame).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const dates = normalizedGames.filter(g => g.completed && g.date).map(g => g.date).sort();
  const value = {
    sport, season, classification: classification || null,
    provider: sport === 'cfb' ? 'CollegeFootballData' : 'CollegeBasketballData',
    sourceUrl: url.origin + '/games',
    ratingSources,
    fetchedAt: new Date().toISOString(),
    latestCompletedGameAt: dates.length ? dates[dates.length - 1] : null,
    gameCount: normalizedGames.length,
    completedGameCount: normalizedGames.filter(g => g.completed).length,
    teamCount: Object.keys(metrics).length,
    coverageWarning: sport === 'cbb' && games.length >= 3000
      ? 'Provider returned the documented 3,000-game maximum; season game coverage may be incomplete.' : null,
    teams: metrics,
    games: normalizedGames.slice(-300)
  };
  cache.set(cacheKey, { cachedAt: Date.now(), value });
  return value;
}
function findTeamMetrics(seasonData, teamName) {
  const key = normalizeTeam(teamName);
  if (!key) return null;
  if (seasonData.teams[key]) return seasonData.teams[key];
  const matches = Object.entries(seasonData.teams).filter(([normalized, row]) =>
    normalized.includes(key) || key.includes(normalized)
  );
  return matches.length === 1 ? matches[0][1] : null;
}
module.exports = { getCollegeSeason, findTeamMetrics, calculateTeamMetrics, normalizeTeam };
