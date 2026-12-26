'use strict';

const { predictProp, predictGame } = require('./modelEngine');

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function finite(v) { return v !== null && v !== '' && Number.isFinite(Number(v)); }

function predictNbaGame(input) {
  const x = input || {};
  const base = predictGame({
    homeRating: x.homeRating, awayRating: x.awayRating,
    homeAdvantage: finite(x.homeAdvantage) ? x.homeAdvantage : 35,
    restDiff: x.restDiff, formDiff: x.formDiff
  });
  if (!base.available) return base;
  const paceDiff = finite(x.paceDiff) ? clamp(Number(x.paceDiff), -8, 8) : 0;
  const injuryDiff = finite(x.injuryRatingDiff) ? clamp(Number(x.injuryRatingDiff), -60, 60) : 0;
  const netDiff = Number(base.ratingDifference) + paceDiff * 1.5 + injuryDiff;
  const p = 1 / (1 + Math.pow(10, -netDiff / 400));
  return {
    ...base, model: 'eliteodds-nba-rating-baseline-v1',
    homeWinProbability: Number(clamp(p, 0.01, 0.99).toFixed(4)),
    awayWinProbability: Number(clamp(1 - p, 0.01, 0.99).toFixed(4)),
    featureAdjustments: { paceDiff, injuryRatingDiff: injuryDiff },
    assumptions: [...base.assumptions, 'NBA pace and injury adjustments are optional supplied inputs, not automatically verified feeds'],
    warning: 'NBA rating baseline only. Requires historical NBA training and out-of-sample validation.'
  };
}

function predictNflGame(input) {
  const x = input || {};
  const base = predictGame({
    homeRating: x.homeRating, awayRating: x.awayRating,
    homeAdvantage: finite(x.homeAdvantage) ? x.homeAdvantage : 48,
    restDiff: x.restDiff, formDiff: x.formDiff
  });
  if (!base.available) return base;
  const qbDiff = finite(x.quarterbackRatingDiff) ? clamp(Number(x.quarterbackRatingDiff), -80, 80) : 0;
  const injuryDiff = finite(x.injuryRatingDiff) ? clamp(Number(x.injuryRatingDiff), -60, 60) : 0;
  const netDiff = Number(base.ratingDifference) + qbDiff + injuryDiff;
  const p = 1 / (1 + Math.pow(10, -netDiff / 400));
  return {
    ...base, model: 'eliteodds-nfl-rating-baseline-v1',
    homeWinProbability: Number(clamp(p, 0.01, 0.99).toFixed(4)),
    awayWinProbability: Number(clamp(1 - p, 0.01, 0.99).toFixed(4)),
    featureAdjustments: { quarterbackRatingDiff: qbDiff, injuryRatingDiff: injuryDiff },
    assumptions: [...base.assumptions, 'Quarterback and injury adjustments are optional supplied inputs, not automatically verified feeds'],
    warning: 'NFL rating baseline only. Requires historical NFL training and out-of-sample validation.'
  };
}


function predictNhlGame(input) {
  const x = input || {};
  const base = predictGame({
    homeRating: x.homeRating, awayRating: x.awayRating,
    homeAdvantage: finite(x.homeAdvantage) ? x.homeAdvantage : 18,
    restDiff: x.restDiff, formDiff: x.formDiff
  });
  if (!base.available) return base;
  const goalieDiff = finite(x.goalieRatingDiff) ? clamp(Number(x.goalieRatingDiff), -80, 80) : 0;
  const specialTeamsDiff = finite(x.specialTeamsDiff) ? clamp(Number(x.specialTeamsDiff), -40, 40) : 0;
  const injuryDiff = finite(x.injuryRatingDiff) ? clamp(Number(x.injuryRatingDiff), -50, 50) : 0;
  const netDiff = Number(base.ratingDifference) + goalieDiff + specialTeamsDiff + injuryDiff;
  const p = 1 / (1 + Math.pow(10, -netDiff / 400));
  return {
    ...base, model: 'eliteodds-nhl-rating-baseline-v1',
    homeWinProbability: Number(clamp(p, 0.01, 0.99).toFixed(4)),
    awayWinProbability: Number(clamp(1 - p, 0.01, 0.99).toFixed(4)),
    featureAdjustments: { goalieRatingDiff: goalieDiff, specialTeamsDiff, injuryRatingDiff: injuryDiff },
    assumptions: [...base.assumptions.map(a => a === 'Home advantage defaults to 35 rating points' ? 'NHL home advantage defaults to 18 rating points' : a), 'Goalie, special-teams and injury adjustments are optional supplied inputs, not automatically verified feeds'],
    warning: 'NHL rating baseline only. It is not trained or validated; goalie confirmation and overtime/3-way market rules must be handled explicitly.'
  };
}

function predictSportProp(sport, input) {
  const x = input || {};
  const minutes = finite(x.minutesAdjustment) ? clamp(Number(x.minutesAdjustment), -0.2, 0.2) : 0;
  const usage = finite(x.usageAdjustment) ? clamp(Number(x.usageAdjustment), -0.2, 0.2) : 0;
  const opponent = finite(x.opponentAdjustment) ? clamp(Number(x.opponentAdjustment), -0.2, 0.2) : 0;
  const role = finite(x.roleAdjustment) ? clamp(Number(x.roleAdjustment), -0.2, 0.2) : 0;
  const combined = clamp((1 + minutes) * (1 + usage) * (1 + opponent) * (1 + role) - 1, -0.4, 0.4);
  const result = predictProp({ ...x, opponentAdjustment: combined });
  if (!result.available) return result;
  return {
    ...result,
    model: `eliteodds-${sport}-prop-baseline-v1`,
    featureAdjustments: { minutes, usage, opponent, role, combined },
    warning: 'Sport-specific statistical baseline, not a trained machine-learning model. Adjustments must be backed by verified inputs and validated historically.'
  };
}


/**
 * CBB and CFB adapters use the shared Elo baseline with sport-appropriate
 * home-advantage defaults. Inputs must come from verified ratings/statistics.
 * These are transparent baselines, not trained or validated sport models.
 */
function predictCbbGame(input) {
  const x = input || {};
  const base = predictGame({
    homeRating: x.homeRating, awayRating: x.awayRating,
    homeAdvantage: finite(x.homeAdvantage) ? x.homeAdvantage : 55,
    restDiff: x.restDiff, formDiff: x.formDiff
  });
  if (!base.available) return base;
  const efficiencyDiff = finite(x.efficiencyDiff) ? clamp(Number(x.efficiencyDiff), -80, 80) : 0;
  const scheduleDiff = finite(x.scheduleStrengthDiff) ? clamp(Number(x.scheduleStrengthDiff), -40, 40) : 0;
  const netDiff = Number(base.ratingDifference) + efficiencyDiff + scheduleDiff;
  const p = 1 / (1 + Math.pow(10, -netDiff / 400));
  return {
    ...base, model: 'eliteodds-cbb-rating-baseline-v1',
    homeWinProbability: Number(clamp(p, 0.01, 0.99).toFixed(4)),
    awayWinProbability: Number(clamp(1 - p, 0.01, 0.99).toFixed(4)),
    featureAdjustments: { efficiencyDiff, scheduleStrengthDiff: scheduleDiff },
    assumptions: [...base.assumptions, 'CBB efficiency and schedule adjustments are optional supplied inputs; verify source and season'],
    warning: 'CBB baseline only. Ratings are supplied by the provider-backed college data adapter; this baseline is not calibrated and requires out-of-sample validation.'
  };
}

function predictCfbGame(input) {
  const x = input || {};
  const base = predictGame({
    homeRating: x.homeRating, awayRating: x.awayRating,
    homeAdvantage: finite(x.homeAdvantage) ? x.homeAdvantage : 48,
    restDiff: x.restDiff, formDiff: x.formDiff
  });
  if (!base.available) return base;
  const efficiencyDiff = finite(x.efficiencyDiff) ? clamp(Number(x.efficiencyDiff), -80, 80) : 0;
  const quarterbackDiff = finite(x.quarterbackRatingDiff) ? clamp(Number(x.quarterbackRatingDiff), -80, 80) : 0;
  const scheduleDiff = finite(x.scheduleStrengthDiff) ? clamp(Number(x.scheduleStrengthDiff), -40, 40) : 0;
  const netDiff = Number(base.ratingDifference) + efficiencyDiff + quarterbackDiff + scheduleDiff;
  const p = 1 / (1 + Math.pow(10, -netDiff / 400));
  return {
    ...base, model: 'eliteodds-cfb-rating-baseline-v1',
    homeWinProbability: Number(clamp(p, 0.01, 0.99).toFixed(4)),
    awayWinProbability: Number(clamp(1 - p, 0.01, 0.99).toFixed(4)),
    featureAdjustments: { efficiencyDiff, quarterbackRatingDiff: quarterbackDiff, scheduleStrengthDiff: scheduleDiff },
    assumptions: [...base.assumptions, 'CFB efficiency, quarterback and schedule adjustments are optional supplied inputs; verify source and season'],
    warning: 'CFB baseline only. Ratings are supplied by the provider-backed college data adapter; optional quarterback inputs are not automatically verified. Requires out-of-sample validation.'
  };
}

module.exports = { predictNbaGame, predictNflGame, predictNhlGame, predictCbbGame, predictCfbGame, predictSportProp };
