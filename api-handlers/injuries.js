'use strict';
const { getInjuries } = require('../lib/injuryFeed');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, error: 'Use GET.' }); }
  const sport = String(req.query && req.query.sport || 'nba').toLowerCase();
  if (!['nba', 'nfl'].includes(sport)) return res.status(400).json({ ok: false, error: 'sport must be nba or nfl.' });
  try { return res.status(200).json({ ok: true, sport, ...(await getInjuries(sport)) }); }
  catch (err) { return res.status(502).json({ ok: false, configured: true, error: 'Injury feed unavailable.', detail: err.message }); }
};
