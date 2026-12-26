'use strict';
const assert = require('assert');
const engine = require('../api-handlers/engine');
assert.deepStrictEqual(engine.normalizeRequestBody({body:'{"type":"cbb-game"}'}), {type:'cbb-game'});
assert.deepStrictEqual(engine.normalizeRequestBody({body:{data:'{"type":"cfb-game"}'}}), {type:'cfb-game'});
const { predictCbbGame, predictCfbGame } = require('../lib/sportModels');

const cbb = predictCbbGame({ homeRating: 1700, awayRating: 1600 });
const cfb = predictCfbGame({ homeRating: 1700, awayRating: 1600 });
assert.strictEqual(cbb.available, true);
assert.strictEqual(cfb.available, true);
assert.ok(cbb.homeWinProbability > 0.5);
assert.ok(cfb.homeWinProbability > 0.5);
assert.notStrictEqual(cbb.model, cfb.model);

const review = engine.evaluate({
  modelProbability: 0.60,
  marketProbability: 0.50,
  modelValidated: true,
  dataQuality: 'verified',
  sampleSize: 40
}, { available: true });
assert.strictEqual(review.grade, 'REVIEW', 'request-body modelValidated must never unlock A/B grades');
assert.ok(review.reasons.some(reason => reason.includes('independently validated')));

const noBet = engine.evaluate({ modelProbability: 0.45, marketProbability: 0.50 }, { available: true });
assert.strictEqual(noBet.grade, 'NO BET');

const { implied, getNoVigPrices } = require('../lib/oddsMatch');
assert.strictEqual(Number(implied(-110).toFixed(4)), 0.5238);
assert.strictEqual(Number(implied(150).toFixed(4)), 0.4);
const oddsEvent = { home_team: 'Duke', away_team: 'North Carolina', bookmakers: [
  { key: 'book-a', markets: [{ key: 'h2h', outcomes: [{ name: 'Duke', price: -150 }, { name: 'North Carolina', price: 130 }] }] },
  { key: 'book-b', markets: [{ key: 'h2h', outcomes: [{ name: 'Duke', price: -140 }, { name: 'North Carolina', price: 120 }] }] }
]};
const oddsRows = getNoVigPrices(oddsEvent, 'Duke', 'North Carolina');
assert.strictEqual(oddsRows.length, 2);
assert.ok(oddsRows.every(x => x.homeProbability > 0.5 && x.homeProbability < 1));
console.log('college engine and odds matching tests passed');
