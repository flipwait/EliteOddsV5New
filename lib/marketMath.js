'use strict';

function finiteNumber(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
}
function probability(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n >= 1) throw new Error('modelProbability must be between 0 and 1.');
  return n;
}
function americanToImplied(odds) {
  if (!finiteNumber(odds) || Number(odds) === 0) throw new Error('American odds must be a non-zero number.');
  const n = Number(odds);
  return n > 0 ? 100 / (n + 100) : Math.abs(n) / (Math.abs(n) + 100);
}
function americanToDecimal(odds) {
  if (!finiteNumber(odds) || Number(odds) === 0) throw new Error('American odds must be a non-zero number.');
  const n = Number(odds);
  return n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n);
}
function calculateEdge(input) {
  const x = input || {};
  const modelP = probability(x.modelProbability);
  const odds = Number(x.selectionOdds);
  const rawMarketP = americanToImplied(odds);
  const decimalOdds = americanToDecimal(odds);
  const hasOpponent = finiteNumber(x.opposingOdds) && Number(x.opposingOdds) !== 0;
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
  const modelValidated = x.modelValidated === true;
  const sampleSize = Math.max(0, Number(x.sampleSize) || 0);
  const reasons = [];
  if (!modelValidated) reasons.push('Model has not been independently validated out of sample.');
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
    warning: 'Calculation only. A probability supplied by an unvalidated model is not a verified forecast. No pick is issued unless model, data and sample requirements are satisfied.'
  };
}
module.exports = { americanToImplied, americanToDecimal, calculateEdge };
