'use strict';
const { getCollegeSeason, findTeamMetrics } = require('../lib/collegeData');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Use GET.' });
  }
  const query = req.query || {};
  const sport = String(query.sport || '').toLowerCase();
  if (!['cbb', 'cfb'].includes(sport)) {
    return res.status(400).json({ ok: false, error: 'sport must be cbb or cfb.' });
  }
  try {
    const data = await getCollegeSeason(sport, {
      season: query.season,
      classification: query.classification
    });
    const home = query.home ? findTeamMetrics(data, query.home) : null;
    const away = query.away ? findTeamMetrics(data, query.away) : null;
    const matchup = query.home && query.away ? {
      home: home ? { team: home.team, rating: home.rating, wins: home.wins, losses: home.losses, winPct: home.winPct, avgMargin: home.avgMargin, avgPointsFor: home.avgPointsFor, avgPointsAgainst: home.avgPointsAgainst, sampleGames: home.games } : null,
      away: away ? { team: away.team, rating: away.rating, wins: away.wins, losses: away.losses, winPct: away.winPct, avgMargin: away.avgMargin, avgPointsFor: away.avgPointsFor, avgPointsAgainst: away.avgPointsAgainst, sampleGames: away.games } : null,
      available: Boolean(home && away),
      warning: 'Ratings are Elo estimates calculated from completed game results in this season only. They are not calibrated win probabilities.'
    } : null;
    return res.status(200).json({ ok: true, ...data, matchup });
  } catch (error) {
    const status = error.status === 503 ? 503 : error.status === 429 ? 429 : 502;
    return res.status(status).json({
      ok: false,
      error: status === 503 ? error.message : 'College data provider request failed.',
      sport, checkedAt: new Date().toISOString()
    });
  }
};
