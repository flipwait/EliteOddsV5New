'use strict';

function finiteNumber(value) {
  return value !== null && value !== undefined && value !== '' &&
    typeof value !== 'boolean' && Number.isFinite(Number(value));
}
function probability(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n >= 1) throw new Error('modelProbability must be between 0 and 1.');
  return n;
}
function americanToImplied(odds) {
  if (!finiteNumber(odds) || Number(odds) === 0 || !Number.isInteger(Number(odds)) || Math.abs(Number(odds)) < 100) {
    throw new Error('American odds must be an integer with an absolute value of at least 100.');
  }
  const n = Number(odds);
  return n > 0 ? 100 / (n + 100) : Math.abs(n) / (Math.abs(n) + 100);
}
function americanToDecimal(odds) {
  if (!finiteNumber(odds) || Number(odds) === 0 || !Number.isInteger(Number(odds)) || Math.abs(Number(odds)) < 100) {
    throw new Error('American odds must be an integer with an absolute value of at least 100.');
  }
  const n = Number(odds);
  return n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n);
}
function calculateEdge(input) {
  const x = input || {};
  const modelP = probability(x.modelProbability);
  const odds = Number(x.selectionOdds);
  const rawMarketP = americanToImplied(odds);
  const decimalOdds = americanToDecimal(odds);
  const opponentProvided = x.opposingOdds !== undefined && x.opposingOdds !== null && x.opposingOdds !== '';
  const hasOpponent = opponentProvided;
  let noVigP = null, overround = null;
  if (hasOpponent) {
    const opposingRaw = americanToImplied(x.opposingOdds);
    overround = rawMarketP + opposingRaw - 1;
    noVigP = rawMarketP / (rawMarketP + opposingRaw);
  }
  const edgeRawPp = (modelP - rawMarketP) * 100;
  const edgeNoVigPp = noVigP === null ? null : (modelP - noVigP) * 100;
  const evPerUnit = modelP * (decimalOdds - 1) - (1 - modelP);
  const evPct = evPerUnit * 100;
  const dataVerified = x.dataQuality === 'verified';
  // Validation cannot be self-attested by a public request. Until a trusted
  // server-side validation record is connected, this calculator never upgrades
  // a calculation to a publishable A/B pick.
  const sampleSize = Number.isInteger(Number(x.sampleSize)) && Number(x.sampleSize) >= 0
    ? Number(x.sampleSize) : 0;
  const reasons = [];
  reasons.push('Server-side out-of-sample model validation is not configured; request flags cannot certify a model.');
  if (!dataVerified) reasons.push('Input data is not marked verified.');
  if (sampleSize < 20) reasons.push('Fewer than 20 relevant observations supplied.');
  if (noVigP === null) reasons.push('Opposing-side odds are missing; vig cannot be removed.');
  let grade = 'REVIEW';
  if (evPerUnit <= 0 || (noVigP !== null && edgeNoVigPp <= 0)) grade = 'NO BET';
  else if (reasons.length === 0 && edgeNoVigPp >= 3 && evPct >= 3) grade = 'A / ELITE';
  else if (reasons.length === 0 && edgeNoVigPp >= 1.5 && evPct > 0) grade = 'B / GOOD';
  else if (reasons.length === 0) grade = 'NO BET';
  return {
    modelProbability: modelP,
    market: {
      selectionAmericanOdds: odds,
      selectionDecimalOdds: Number(decimalOdds.toFixed(5)),
      rawImpliedProbability: Number(rawMarketP.toFixed(6)),
      noVigProbability: noVigP === null ? null : Number(noVigP.toFixed(6)),
      overround: overround === null ? null : Number(overround.toFixed(6))
    },
    edge: {
      versusRawMarketPp: Number(edgeRawPp.toFixed(2)),
      versusNoVigMarketPp: edgeNoVigPp === null ? null : Number(edgeNoVigPp.toFixed(2))
    },
    expectedValue: {
      perUnitStake: Number(evPerUnit.toFixed(5)),
      percentOfStake: Number(evPct.toFixed(2)),
      formula: 'p * (decimalOdds - 1) - (1 - p)'
    },
    grade, reasons,
    eligibleForPick: grade === 'A / ELITE' || grade === 'B / GOOD',
    warning: 'Calculation only. Client-supplied validation flags are ignored. A/B grades and pick eligibility remain disabled until trusted server-side out-of-sample validation is implemented.'
  };
}
module.exports = { americanToImplied, americanToDecimal, calculateEdge };
