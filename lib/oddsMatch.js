'use strict';

const SPORT_KEYS = {
  nba: 'basketball_nba', nfl: 'americanfootball_nfl', nhl: 'icehockey_nhl',
  cbb: 'basketball_ncaab', cfb: 'americanfootball_ncaaf'
};
const normalize = value => String(value || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
function implied(odds) {
  const n = Number(odds);
  if (!Number.isFinite(n) || n === 0) return null;
  return n > 0 ? 100 / (n + 100) : Math.abs(n) / (Math.abs(n) + 100);
}
function median(values) {
  const a = values.slice().sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function teamMatches(a, b) {
  const x = normalize(a), y = normalize(b);
  return Boolean(x && y && (x === y || x.endsWith(' ' + y) || y.endsWith(' ' + x)));
}
function eventMatches(event, home, away) {
  return teamMatches(event.home_team, home) && teamMatches(event.away_team, away) ||
    teamMatches(event.home_team, away) && teamMatches(event.away_team, home);
}
function getNoVigPrices(event, home, away) {
  const rows = [];
  for (const book of event.bookmakers || []) {
    const market = (book.markets || []).find(m => m.key === 'h2h');
    if (!market) continue;
    const homeOutcome = (market.outcomes || []).find(o => teamMatches(o.name, home));
    const awayOutcome = (market.outcomes || []).find(o => teamMatches(o.name, away));
    const hp = homeOutcome && implied(homeOutcome.price);
    const ap = awayOutcome && implied(awayOutcome.price);
    if (hp == null || ap == null || hp + ap <= 0) continue;
    const selected = hp / (hp + ap);
    rows.push({ bookmaker: book.key, homeProbability: selected, updatedAt: book.last_update || null });
  }
  return rows;
}
async function findMatchOdds(sport, homeTeam, awayTeam) {
  const key = process.env.THE_ODDS_API_KEY || process.env.ODDS_API_KEY;
  const sportKey = SPORT_KEYS[sport];
  if (!key || !sportKey) return { available: false, reason: !key ? 'Odds API key is not configured.' : 'Unsupported sport.' };
  const url = new URL(`https://api.the-odds-api.com/v4/sports/${sportKey}/odds`);
  url.searchParams.set('regions', 'us');
  url.searchParams.set('markets', 'h2h');
  url.searchParams.set('oddsFormat', 'american');
  const response = await fetch(url.toString(), { headers: { Accept: 'application/json', 'x-api-key': key }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) {
    const error = new Error(`Odds provider returned HTTP ${response.status}.`);
    error.status = response.status; throw error;
  }
  const events = await response.json();
  const matches = (Array.isArray(events) ? events : []).filter(e => eventMatches(e, homeTeam, awayTeam));
  if (matches.length !== 1) return { available: false, reason: matches.length ? 'More than one event matched; refusing ambiguous odds.' : 'No exact upcoming event match found.', eventsChecked: Array.isArray(events) ? events.length : 0 };
  const event = matches[0];
  const books = getNoVigPrices(event, homeTeam, awayTeam);
  if (!books.length) return { available: false, reason: 'Matched event has no paired two-way h2h prices.', eventId: event.id || null, commenceTime: event.commence_time || null };
  const prices = books.map(x => x.homeProbability);
  return {
    available: true, market: 'h2h', method: 'median_bookmaker_no_vig',
    homeProbability: Number(median(prices).toFixed(4)), bookmakerCount: books.length,
    eventId: event.id || null, homeTeam: event.home_team, awayTeam: event.away_team,
    commenceTime: event.commence_time || null,
    latestBookUpdate: books.map(x => x.updatedAt).filter(Boolean).sort().slice(-1)[0] || null,
    fetchedAt: new Date().toISOString(), bookmakers: books
  };
}
module.exports = { findMatchOdds, implied, getNoVigPrices };
