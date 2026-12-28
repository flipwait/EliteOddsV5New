'use strict';
const assert = require('node:assert/strict');
const { americanToImplied, americanToDecimal, calculateEdge } = require('../lib/marketMath');
assert.equal(americanToImplied(-110), 110 / 210);
assert.equal(americanToImplied(150), 0.4);
assert.equal(americanToDecimal(-110), 1 + 100 / 110);
const good = calculateEdge({
  modelProbability: 0.60, selectionOdds: -105, opposingOdds: -115,
  modelValidated: true, dataQuality: 'verified', sampleSize: 100
});
assert.ok(good.market.noVigProbability !== null);
assert.equal(good.grade, 'REVIEW');
assert.equal(good.eligibleForPick, false);
assert.ok(good.reasons.some(reason => reason.includes('Server-side out-of-sample')));
const review = calculateEdge({ modelProbability: 0.60, selectionOdds: -110 });
assert.equal(review.grade, 'REVIEW');
assert.equal(review.market.noVigProbability, null);
assert.equal(review.eligibleForPick, false);
const noBet = calculateEdge({
  modelProbability: 0.40, selectionOdds: -150, opposingOdds: 130,
  modelValidated: true, dataQuality: 'verified', sampleSize: 100
});
assert.equal(noBet.grade, 'NO BET');
assert.equal(noBet.eligibleForPick, false);
assert.throws(() => calculateEdge({modelProbability: 1, selectionOdds: -110}));
assert.throws(() => calculateEdge({modelProbability: 0.55, selectionOdds: -110, opposingOdds: 0}));
assert.throws(() => calculateEdge({modelProbability: 0.55, selectionOdds: -99}));
const spoofedValidation = calculateEdge({
  modelProbability: 0.60, selectionOdds: -105, opposingOdds: -115,
  modelValidated: true, dataQuality: 'verified', sampleSize: 100
});
assert.equal(spoofedValidation.grade, 'REVIEW');
assert.equal(spoofedValidation.eligibleForPick, false);
console.log('edge tests passed');
