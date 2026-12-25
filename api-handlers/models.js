'use strict';

const { predictProp, predictGame } = require('../lib/modelEngine');
const { predictNbaGame, predictNflGame, predictNhlGame, predictCbbGame, predictCfbGame, predictSportProp } = require('../lib/sportModels');
const { savePrediction } = require('../lib/db');
const { assessSignal } = require('../lib/intelligence');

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
    } else if (type === 'nhl-game' || type === 'cbb-game' || type === 'cfb-game') {
      prediction = predictNhlGame(body);
    } else {
      return res.status(400).json({ ok: false, error: 'type must be prop, game, nba-game, nfl-game, nhl-game, nba-prop, nfl-prop or nhl-prop.' });
    }
    const generatedAt = new Date().toISOString();
    const selectedProbability = probabilityFor(type, prediction, body);
    const signal = selectedProbability == null ? null : assessSignal({
      modelProbability: selectedProbability, marketProbability: normalizeProbability(body.marketProbability),
      spread: body.spread, liquidity: body.liquidity, dataAgeMinutes: body.dataAgeMinutes, dataQuality: body.dataQuality
    });
    let saved = null;
    let persistence = 'not_configured';
    if (prediction && prediction.available && process.env.DATABASE_URL && body.save !== false) {
      try {
        saved = await savePrediction({
          sport: body.sport || (type.startsWith('nba') ? 'nba' : type.startsWith('nfl') ? 'nfl' : type.startsWith('nhl') ? 'nhl' : 'unknown'),
          model: prediction.model, marketType: body.marketType || type,
          eventId: body.eventId, subject: body.subject, selection: body.selection,
          input: body, prediction,
          modelProbability: probabilityFor(type, prediction, body),
          marketProbability: normalizeProbability(body.marketProbability),
          projection: prediction.projection,
          line: prediction.line,
          confidence: prediction.confidence,
          dataQuality: body.dataQuality || 'unverified', grade: body.grade || null, stakeUnits: body.stakeUnits
        });
        persistence = 'saved';
      } catch (dbError) {
        persistence = 'save_failed';
      }
    }
    return res.status(200).json({ ok: true, generatedAt, prediction, signal, persistence, predictionId: saved && saved.id });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Prediction could not be calculated.' });
  }
};
