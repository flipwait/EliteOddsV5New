'use strict';

const SPORT_KEYS = {
  nba: 'basketball_nba', nfl: 'americanfootball_nfl', nhl: 'icehockey_nhl',
  cbb: 'basketball_ncaab', cfb: 'americanfootball_ncaaf'
};
const ALIASES = {
  'unc':['north carolina','unc tar heels','north carolina tar heels'],
  'uconn':['connecticut','uconn huskies','connecticut huskies'],
  'usc':['southern california','usc trojans'],
  'ole miss':['mississippi','mississippi rebels'],
  'miami':['miami florida'],
  'lsu':['louisiana state','lsu tigers'],
  'penn state':['pennsylvania state','penn state nittany lions'],
  'nc state':['north carolina state','ncsu','nc state wolfpack'],
  'smu':['southern methodist','smu mustangs'],
  'tcu':['texas christian','tcu horned frogs'],
  'uab':['alabama birmingham'],
  'utsa':['texas san antonio'],
  'byu':['brigham young'],
  'vcu':['virginia commonwealth'],
  'unlv':['nevada las vegas'],
  'st johns':['st johns red storm','saint johns'],
  'georgia tech':['georgia institute of technology'],
  'ucf':['central florida'],
  'ucla':['california los angeles'],
  'fau':['florida atlantic'],
  'fiu':['florida international'],
  'utsa roadrunners':['texas san antonio'],
  'ny giants':['new york giants'], 'ny jets':['new york jets'],
  'la rams':['los angeles rams'], 'la chargers':['los angeles chargers'],
  'golden state':['golden state warriors'], 'ny knicks':['new york knicks'],
  'la lakers':['los angeles lakers'], 'la clippers':['los angeles clippers'], 'philadelphia 76ers':['philadelphia 76ers','phi 76ers','sixers'], 'sixers':['philadelphia 76ers','phi 76ers'], 'la clippers':['los angeles clippers','los angeles clippers basketball'], 'los angeles clippers':['la clippers'], 'golden state warriors':['gs warriors','gsw'], 'oklahoma city thunder':['okc thunder','okc'], 'new york knicks':['ny knicks','nyk'], 'brooklyn nets':['bkn nets','bk nets']
};
const normalize = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and')
  .replace(/\bst\.?\b/g, 'saint').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const aliasIndex = (() => {
  const out = new Map();
  for (const [canonical, aliases] of Object.entries(ALIASES)) {
    out.set(normalize(canonical), normalize(canonical));
    for (const alias of aliases) out.set(normalize(alias), normalize(canonical));
  }
  return out;
})();
function canonical(value) {
  const n = normalize(value);
  return aliasIndex.get(n) || n;
}
function teamMatches(a, b) {
  const x = canonical(a), y = canonical(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // Allow a full provider name to contain a short school/team name, but avoid
  // one-token collisions such as "Miami" matching unrelated city strings.
  const shorter = x.length <= y.length ? x : y;
  const longer = x.length <= y.length ? y : x;
  return shorter.length >= 5 && (longer.startsWith(shorter + ' ') || longer.endsWith(' ' + shorter));
}
function eventMatches(event, home, away) {
  return (teamMatches(event.home_team, home) && teamMatches(event.away_team, away)) ||
    (teamMatches(event.home_team, away) && teamMatches(event.away_team, home));
}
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
    rows.push({ bookmaker: book.key, homeProbability: hp / (hp + ap), updatedAt: book.last_update || null });
  }
  return rows;
}
function timeDistanceMs(a, b) {
  const x = Date.parse(a), y = Date.parse(b);
  return Number.isFinite(x) && Number.isFinite(y) ? Math.abs(x-y) : null;
}
async function findMatchOdds(sport, homeTeam, awayTeam, options = {}) {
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
  const candidates = (Array.isArray(events) ? events : []).filter(e => eventMatches(e, homeTeam, awayTeam));
  const requestedTime = options.commenceTime || options.eventTime || options.startTime || null;
  let matches = candidates;
  if (requestedTime) {
    const ranked = candidates.map(e => ({ event:e, distance:timeDistanceMs(e.commence_time, requestedTime) }))
      .filter(x => x.distance != null && x.distance <= 36*60*60*1000)
      .sort((a,b)=>a.distance-b.distance);
    if (ranked.length === 1 || (ranked.length > 1 && ranked[0].distance < ranked[1].distance)) matches = [ranked[0].event];
    else matches = [];
  }
  if (matches.length !== 1) return {
    available: false,
    reason: candidates.length === 0 ? 'No upcoming event matched both teams.' :
      (matches.length > 1 ? 'Multiple events matched; add the scheduled start time to avoid choosing the wrong game.' : 'No unambiguous event matched the requested start time.'),
    eventsChecked: Array.isArray(events) ? events.length : 0,
    candidateCount: candidates.length,
    requested: { sport, homeTeam, awayTeam, commenceTime: requestedTime }
  };
  const event = matches[0];
  const books = getNoVigPrices(event, homeTeam, awayTeam);
  if (!books.length) return { available: false, reason: 'Matched event has no paired two-way h2h prices.', eventId: event.id || null, commenceTime: event.commence_time || null, event: {homeTeam:event.home_team,awayTeam:event.away_team} };
  const prices = books.map(x => x.homeProbability);
  return {
    available: true, market: 'h2h', method: 'median_bookmaker_no_vig',
    homeProbability: Number(median(prices).toFixed(4)), bookmakerCount: books.length,
    eventId: event.id || null, homeTeam, awayTeam, providerHomeTeam: event.home_team, providerAwayTeam: event.away_team,
    commenceTime: event.commence_time || null,
    latestBookUpdate: books.map(x => x.updatedAt).filter(Boolean).sort().slice(-1)[0] || null,
    fetchedAt: new Date().toISOString(), bookmakers: books
  };
}
module.exports = { findMatchOdds, implied, getNoVigPrices, normalize, canonical, teamMatches, eventMatches, timeDistanceMs };
