'use strict';

/**
 * EliteOdds 4.0 transparent baseline prediction engine.
 * This is a statistical baseline, not a trained/validated ML model.
 * It deliberately refuses to score thin or invalid samples.
 */

function finite(n) { return Number.isFinite(Number(n)); }
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function mean(xs) { return xs.reduce((a, b) => a + b, 0) / xs.length; }
function variance(xs, mu) {
  if (xs.length < 2) return 0;
  return xs.reduce((s, x) => s + Math.pow(x - mu, 2), 0) / (xs.length - 1);
}
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return sign * y;
}
function normalCdf(x) { return 0.5 * (1 + erf(x / Math.SQRT2)); }

function predictProp(input) {
  const line = Number(input && input.line);
  const raw = Array.isArray(input && input.samples) ? input.samples : [];
  const samples = raw.map(Number).filter(Number.isFinite);
  const seasonAverage = finite(input && input.seasonAverage) ? Number(input.seasonAverage) : null;
  const minSample = Math.max(5, Math.min(20, Number(input && input.minSample) || 8));
  if (!Number.isFinite(line) || samples.length < minSample) {
    return { available: false, reason: 'Insufficient valid game-log sample', sampleSize: samples.length, requiredSample: minSample };
  }
  const observedMean = mean(samples);
  const sampleSd = Math.sqrt(variance(samples, observedMean));
  if (!Number.isFinite(sampleSd) || sampleSd <= 0) {
    return { available: false, reason: 'Not enough variation to estimate uncertainty', sampleSize: samples.length };
  }

  // Shrink small samples toward season average to reduce overreaction to recent form.
  const priorWeight = seasonAverage == null ? 0 : clamp(8 / (samples.length + 8), 0.15, 0.55);
  const projectedMean = seasonAverage == null
    ? observedMean
    : observedMean * (1 - priorWeight) + seasonAverage * priorWeight;
  const adjustment = finite(input.opponentAdjustment) ? clamp(Number(input.opponentAdjustment), -0.2, 0.2) : 0;
  const adjustedMean = projectedMean * (1 + adjustment);
  const sd = Math.max(sampleSd, Math.sqrt(Math.max(adjustedMean, 0.1)) * 0.55);

  // Continuity correction for integer-valued stats.
  const overProb = clamp(1 - normalCdf((line + 0.5 - adjustedMean) / sd), 0.001, 0.999);
  const underProb = 1 - overProb;
  const confidence = clamp(35 + Math.min(samples.length, 20) * 1.6 - (sampleSd / Math.max(adjustedMean, 1)) * 20, 25, 78);
  return {
    available: true,
    model: 'eliteodds-statistical-baseline-v1',
    projection: Number(adjustedMean.toFixed(2)),
    line,
    overProbability: Number(overProb.toFixed(4)),
    underProbability: Number(underProb.toFixed(4)),
    confidence: Math.round(confidence),
    sampleSize: samples.length,
    sampleMean: Number(observedMean.toFixed(2)),
    seasonAverage,
    sampleStdDev: Number(sampleSd.toFixed(2)),
    priorWeight: Number(priorWeight.toFixed(3)),
    opponentAdjustment: adjustment,
    assumptions: ['Normal approximation to game-log outcomes', 'Recent sample shrunk toward season average when supplied', 'Opponent adjustment is capped at +/-20%'],
    warning: 'Baseline projection only. Validate against historical out-of-sample results before relying on it.'
  };
}

function predictGame(input) {
  const h = input || {};
  const homeRating = Number(h.homeRating);
  const awayRating = Number(h.awayRating);
  if (!Number.isFinite(homeRating) || !Number.isFinite(awayRating)) {
    return { available: false, reason: 'Provide comparable numeric homeRating and awayRating values.' };
  }
  const homeAdvantage = finite(h.homeAdvantage) ? clamp(Number(h.homeAdvantage), -100, 100) : 35;
  const restDiff = finite(h.restDiff) ? clamp(Number(h.restDiff), -3, 3) * 4 : 0;
  const formDiff = finite(h.formDiff) ? clamp(Number(h.formDiff), -20, 20) : 0;
  const diff = homeRating - awayRating + homeAdvantage + restDiff + formDiff;
  // Elo-style logistic probability, explicitly labeled as rating-based.
  const homeProbability = 1 / (1 + Math.pow(10, -diff / 400));
  return {
    available: true,
    model: 'eliteodds-elo-baseline-v1',
    homeWinProbability: Number(clamp(homeProbability, 0.01, 0.99).toFixed(4)),
    awayWinProbability: Number(clamp(1 - homeProbability, 0.01, 0.99).toFixed(4)),
    ratingDifference: Number(diff.toFixed(1)),
    confidence: Math.round(clamp(50 + Math.abs(diff) / 12, 50, 78)),
    assumptions: ['Elo-style rating comparison', 'Home advantage defaults to 35 rating points', 'Rest/form adjustments must be supplied from verified data'],
    warning: 'Rating-based baseline, not a trained sport-specific model. Do not treat as a betting recommendation.'
  };
}

module.exports = { predictProp, predictGame, normalCdf };
