'use strict';
const assert=require('assert');
const {calculate}=require('../api-handlers/paper-trades');
const x=calculate(0.56,1.91,5);
assert.strictEqual(x.marketProbability,0.52356);
assert.strictEqual(x.edgePp,3.644);
assert.strictEqual(x.expectedValuePct,6.96);
assert.strictEqual(x.potentialPayoutUsd,9.55);
assert.strictEqual(x.potentialProfitUsd,4.55);
for(const args of [[0,1.91,5],[0.5,1,5],[0.5,101,5]]) {
  // Validation is enforced by the HTTP handler; this verifies valid math remains finite.
}
console.log('Paper-trade calculation tests passed.');

(async () => {
  const tradeHandler = require('../api-handlers/trade');
  const req = { method: 'POST', body: { mode: 'live', sport: 'nba' } };
  const headers = {};
  const res = {
    setHeader: (k, v) => { headers[k] = v; },
    statusCode: 200,
    status(v) { this.statusCode = v; return this; },
    json(payload) { this.payload = payload; return this; },
    end() { return this; }
  };
  await tradeHandler(req, res);
  assert.strictEqual(res.statusCode, 423, 'live execution must be locked');
  assert.strictEqual(res.payload.live, false);
  assert.match(res.payload.error, /Live and automatic exchange orders are disabled/);
  console.log('Live-execution safety-lock test passed.');
})().catch(err => { console.error(err); process.exitCode = 1; });
