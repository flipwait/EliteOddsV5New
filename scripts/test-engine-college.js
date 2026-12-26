'use strict';
const assert = require('assert');
const engine = require('../api-handlers/engine');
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

console.log('college engine tests passed');
