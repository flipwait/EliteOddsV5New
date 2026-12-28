'use strict';

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function num(v) { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : n; }

// A conservative research filter. It intentionally prefers NO BET when inputs are weak.
function assessSignal(input) {
  const x = input || {};
  const model = num(x.modelProbability);
  const market = num(x.marketProbability);
  const spread = num(x.spread);
  const liquidity = num(x.liquidity);
  const age = num(x.dataAgeMinutes);
  const quality = String(x.dataQuality || 'unverified').toLowerCase();
  const reasons = [];
  if (model == null || market == null || model < 0 || model > 1 || market < 0 || market > 1) {
    return { decision: 'NO BET', eligible: false, edge: null, reasons: ['A valid model probability and market probability are required.'] };
  }
  const edge = model - market;
  const absEdge = Math.abs(edge);
  if (quality !== 'verified' && quality !== 'high') reasons.push('Data quality is not verified.');
  if (age != null && age > 15) reasons.push('Input data is older than 15 minutes.');
  if (age == null) reasons.push('Data freshness is unknown.');
  if (spread != null && spread > 0.06) reasons.push('Market spread is wide (>6 percentage points).');
  if (liquidity != null && liquidity < 500) reasons.push('Market liquidity is below the default $500 research threshold.');
  if (spread == null) reasons.push('Spread information is missing.');
  if (liquidity == null) reasons.push('Liquidity information is missing.');
  if (absEdge < 0.04) reasons.push('Estimated edge is below the 4 percentage-point research threshold.');
  const hardStop = quality === 'stale' || (age != null && age > 60) || absEdge < 0.04 || (spread != null && spread > 0.12);
  const blocked = hardStop || reasons.length >= 3;
  return {
    decision: blocked ? 'NO BET' : reasons.length ? 'WATCH' : 'REVIEW',
    eligible: !blocked,
    edge: Number(edge.toFixed(4)),
    edgePercentagePoints: Number((edge * 100).toFixed(1)),
    reasons: reasons.length ? reasons : ['Inputs pass basic quality filters; this is a research signal, not a betting instruction.'],
    thresholds: { minimumAbsoluteEdge: 0.04, maxPreferredSpread: 0.06, minimumPreferredLiquidity: 500, maxPreferredAgeMinutes: 15 }
  };
}

function compareModels(models) {
  const rows = (Array.isArray(models) ? models : []).map(m => ({
    name: String(m.name || m.model || 'Unnamed model'),
    probability: num(m.probability)
  })).filter(m => m.probability != null && m.probability >= 0 && m.probability <= 1);
  if (!rows.length) return { available: false, models: [], disagreement: null, note: 'No valid model probabilities supplied.' };
  const values = rows.map(x => x.probability);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const spread = Math.max(...values) - Math.min(...values);
  return {
    available: true, models: rows, meanProbability: Number(mean.toFixed(4)),
    disagreement: Number(spread.toFixed(4)),
    disagreementLabel: spread >= 0.15 ? 'High disagreement' : spread >= 0.07 ? 'Moderate disagreement' : 'Low disagreement',
    note: 'Model agreement is not proof of correctness; models may share biased inputs.'
  };
}

function detectMovement(previous, current, threshold = 0.03) {
  const a = num(previous), b = num(current);
  if (a == null || b == null) return null;
  const change = b - a;
  if (Math.abs(change) < clamp(Number(threshold) || 0.03, 0.005, 0.25)) return null;
  return { direction: change > 0 ? 'UP' : 'DOWN', change: Number(change.toFixed(4)), changePercentagePoints: Number((change * 100).toFixed(1)) };
}

module.exports = { assessSignal, compareModels, detectMovement };
