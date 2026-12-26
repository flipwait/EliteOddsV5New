'use strict';

const { predictProp, predictGame } = require('../lib/modelEngine');
const { predictNbaGame, predictNflGame, predictNhlGame, predictCbbGame, predictCfbGame, predictSportProp } = require('../lib/sportModels');
const { savePrediction } = require('../lib/db');
const { assessSignal } = require('../lib/intelligence');
const { getCollegeSeason, findTeamMetrics } = require('../lib/collegeData');

function probabilityFor(type, prediction, body) {
  if (!prediction || !prediction.available) return null;
  if (type === 'game' || type === 'nba-game' || type === 'nfl-game' || type === 'nhl-game' || type === 'cbb-game' || type === 'cfb-game') {
    return String(body.selection || 'home').toLowerCase().includes('away')
      ? prediction.awayWinProbability : prediction.homeWinProbability;
  }
  if (type.endsWith('-prop') || type === 'prop') {
    return String(body.selection || 'over').toLowerCase().includes('under')
      ? prediction.underProbability : prediction.overProbability;
  }
  return null;
}
function normalizeProbability(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const p = n > 1 && n <= 100 ? n / 100 : n;
  return p >= 0 && p <= 1 ? p : null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST with a prediction input.' });
  }
  try {
    const body = req.body || {};
    if (body.stakeUnits != null && (!Number.isFinite(Number(body.stakeUnits)) || Number(body.stakeUnits) <= 0))
      return res.status(400).json({ ok: false, error: 'stakeUnits must be a positive number.' });
    const type = String(body.type || '').toLowerCase();
    let prediction;
    let modelInput = body;
    let collegeDataMeta = null;
    if (type === 'prop' || type === 'nba-prop' || type === 'nfl-prop' || type === 'nhl-prop') {
      if (!Array.isArray(body.samples) || body.samples.length > 100) {
        return res.status(400).json({ ok: false, error: 'samples must be an array of at most 100 recent results.' });
      }
      prediction = type === 'prop' ? predictProp(body) : predictSportProp(type.startsWith('nba') ? 'nba' : type.startsWith('nhl') ? 'nhl' : 'nfl', body);
    } else if (type === 'game') {
      prediction = predictGame(body);
    } else if (type === 'nba-game') {
      prediction = predictNbaGame(body);
    } else if (type === 'nfl-game') {
      prediction = predictNflGame(body);
    } else if (type === 'nhl-game') {
      prediction = predictNhlGame(body);
    } else if (type === 'cbb-game' || type === 'cfb-game') {
      // When both team names are supplied, prefer provider-derived season Elo
      // over caller-supplied ratings. Never invent fallback ratings.
      if (body.homeTeam && body.awayTeam && body.useCollegeData !== false) {
        try {
          const sport = type === 'cbb-game' ? 'cbb' : 'cfb';
          const seasonData = await getCollegeSeason(sport, {
            season: body.season,
            classification: body.classification
          });
          const homeMetrics = findTeamMetrics(seasonData, body.homeTeam);
          const awayMetrics = findTeamMetrics(seasonData, body.awayTeam);
          if (!homeMetrics || !awayMetrics) {
            return res.status(422).json({
              ok: false, status: 'review', error: 'Could not match both teams to completed-game data for this season.',
              sport, season: seasonData.season, source: seasonData.provider,
              matched: { home: Boolean(homeMetrics), away: Boolean(awayMetrics) },
              instruction: 'Check team spelling, season, and provider coverage. No prediction was generated.'
            });
          }
          modelInput = {
            ...body,
            homeRating: homeMetrics.rating,
            awayRating: awayMetrics.rating,
            homeDataGames: homeMetrics.games,
            awayDataGames: awayMetrics.games,
            ...(sport === 'cbb' && homeMetrics.netRating != null && awayMetrics.netRating != null
              ? { efficiencyDiff: homeMetrics.netRating - awayMetrics.netRating } : {})
          };
          collegeDataMeta = {
            provider: seasonData.provider,
            sourceUrl: seasonData.sourceUrl,
            fetchedAt: seasonData.fetchedAt,
            latestCompletedGameAt: seasonData.latestCompletedGameAt,
            coverageWarning: seasonData.coverageWarning,
            ratingSources: seasonData.ratingSources,
            season: seasonData.season,
            teams: {
              home: { name: homeMetrics.team, rating: homeMetrics.rating, ratingSource: homeMetrics.ratingSource || 'computed_fallback_elo', games: homeMetrics.games, winPct: homeMetrics.winPct, avgMargin: homeMetrics.avgMargin, netRating: homeMetrics.netRating },
              away: { name: awayMetrics.team, rating: awayMetrics.rating, ratingSource: awayMetrics.ratingSource || 'computed_fallback_elo', games: awayMetrics.games, winPct: awayMetrics.winPct, avgMargin: awayMetrics.avgMargin, netRating: awayMetrics.netRating }
            },
            method: 'season-only Elo from completed game results; initial rating 1500'
          };
        } catch (dataError) {
          return res.status(dataError.status === 503 ? 503 : 502).json({
            ok: false, status: 'review', error: 'College team data is unavailable; no automatic prediction was generated.',
            detail: dataError.status === 503 ? dataError.message : 'Provider request failed or quota was exceeded.'
          });
        }
      }
      prediction = type === 'cbb-game' ? predictCbbGame(modelInput) : predictCfbGame(modelInput);
      if (collegeDataMeta && prediction && prediction.available) {
        prediction.dataSource = collegeDataMeta;
        prediction.dataQuality = 'provider_data_unvalidated';
        prediction.warning = 'Provider-derived team ratings are available, but this baseline model is not calibrated or validated. Treat as REVIEW until out-of-sample validation is completed.';
      }
    } else {
      return res.status(400).json({ ok: false, error: 'type must be prop, game, nba-game, nfl-game, nhl-game, cbb-game, cfb-game, nba-prop, nfl-prop or nhl-prop.' });
    }
    const generatedAt = new Date().toISOString();
    const selectedProbability = probabilityFor(type, prediction, modelInput);
    const signal = selectedProbability == null ? null : assessSignal({
      modelProbability: selectedProbability, marketProbability: normalizeProbability(body.marketProbability),
      spread: body.spread, liquidity: body.liquidity, dataAgeMinutes: body.dataAgeMinutes, dataQuality: body.dataQuality
    });
    let saved = null;
    let persistence = 'not_configured';
    if (prediction && prediction.available && process.env.DATABASE_URL && body.save !== false) {
      try {
        saved = await savePrediction({
          sport: body.sport || (type.startsWith('nba') ? 'nba' : type.startsWith('nfl') ? 'nfl' : type.startsWith('nhl') ? 'nhl' : type.startsWith('cbb') ? 'cbb' : type.startsWith('cfb') ? 'cfb' : 'unknown'),
          model: prediction.model, marketType: body.marketType || type,
          eventId: body.eventId, subject: body.subject, selection: body.selection,
          input: { ...modelInput, collegeData: collegeDataMeta }, prediction,
          modelProbability: probabilityFor(type, prediction, modelInput),
          marketProbability: normalizeProbability(body.marketProbability),
          projection: prediction.projection,
          line: prediction.line,
          confidence: prediction.confidence,
          dataQuality: collegeDataMeta ? 'provider_data_unvalidated' : (body.dataQuality || 'unverified'), grade: collegeDataMeta ? 'REVIEW' : (body.grade || null), stakeUnits: body.stakeUnits
        });
        persistence = 'saved';
      } catch (dbError) {
        persistence = 'save_failed';
      }
    }
    return res.status(200).json({ ok: true, generatedAt, prediction, signal, collegeData: collegeDataMeta, persistence, predictionId: saved && saved.id });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Prediction could not be calculated.' });
  }
};
