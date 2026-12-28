'use strict';
const assert = require('assert');
const path = require('path');
const dbPath = require.resolve('../lib/db');
const inserts = [];
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true, exports: {
    query: async (sql, params) => {
      if (/^\s*SELECT/i.test(sql)) return { rows: [], rowCount: 0 };
      inserts.push({ sql, params });
      return { rows: [], rowCount: 1 };
    }
  }
};
process.env.ELITEODDS_ADMIN_KEY = 'test-admin';
process.env.THE_ODDS_API_KEY = 'test-odds';
global.fetch = async (url) => ({
  ok: true, status: 200,
  headers: { get: (name) => ({ 'x-requests-remaining': '485', 'x-requests-used': '15', 'x-requests-last': '3' }[name] || null) },
  json: async () => [{
    id: 'event-1', sport_title: 'NBA', home_team: 'Home', away_team: 'Away',
    commence_time: '2026-12-26T00:00:00Z',
    bookmakers: [{ key: 'book-a', title: 'Book A', last_update: '2026-12-25T18:00:00Z',
      markets: [
        { key: 'h2h', outcomes: [{ name: 'Home', price: -110 }, { name: 'Away', price: 100 }] },
        { key: 'spreads', outcomes: [{ name: 'Home', price: -110, point: -2.5 }] },
        { key: 'totals', outcomes: [{ name: 'Over', price: -105, point: 220.5 }] }
      ]
    }]
  }]
});
const handler = require('../api-handlers/market-snapshots');
function response() {
  return { statusCode: 200, headers: {}, setHeader(k,v){this.headers[k]=v;}, status(n){this.statusCode=n;return this;}, json(body){this.body=body;return this;} };
}
(async () => {
  const res = response();
  await handler({ method: 'POST', headers: { 'x-admin-key': 'test-admin' }, body: { sport: 'nba' } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.body.snapshotsSaved, 4);
  assert.strictEqual(inserts.length, 1);
  assert.match(inserts[0].sql, /INSERT INTO market_snapshots/);
  const params = inserts[0].params;
  assert(params.includes('the-odds-api'));
  assert(params.includes('nba'));
  assert(params.some(x => typeof x === 'string' && x.includes('not been removed')));
  const bad = response();
  await handler({ method: 'POST', headers: {}, body: { sport: 'nba' } }, bad);
  assert.strictEqual(bad.statusCode, 401);
  const invalid = response();
  await handler({ method: 'POST', headers: { 'x-admin-key': 'test-admin' }, body: { sport: 'soccer' } }, invalid);
  assert.strictEqual(invalid.statusCode, 400);
  process.stdout.write('Market snapshot tests passed: persistence mapping, vig labeling, auth, input validation.\\n');
})().catch(err => { console.error(err); process.exit(1); });
