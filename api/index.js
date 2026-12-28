'use strict';

// Consolidated Vercel entry point. Load only the requested handler so a missing
// or broken unrelated module cannot take down every API route (notably auth).
// Keep require() calls static inside loaders so Vercel can trace each file.
const handlers = {
  'ai': () => require('../api-handlers/ai'),
  'auth': () => require('../api-handlers/auth'),
  'backtest': () => require('../api-handlers/backtest'),
  'connections': () => require('../api-handlers/connections'),
  'college-data': () => require('../api-handlers/college-data'),
  'data-health': () => require('../api-handlers/data-health'),
  'discord': () => require('../api-handlers/discord'),
  'database-health': () => require('../api-handlers/database-health'),
  'games': () => require('../api-handlers/games'),
  'health': () => require('../api-handlers/health'),
  'historical-lab': () => require('../api-handlers/historical-lab'),
  'system-check': () => require('../api-handlers/system-check'),
  'engine': () => require('../api-handlers/engine'),
  'edge': () => require('../api-handlers/edge'),
  'execution-config': () => require('../api-handlers/execution-config'),
  'injuries': () => require('../api-handlers/injuries'),
  'market-alerts': () => require('../api-handlers/market-alerts'),
  'misc': () => require('../api-handlers/misc'),
  'model-compare': () => require('../api-handlers/model-compare'),
  'model-health': () => require('../api-handlers/model-health'),
  'market-snapshots': () => require('../api-handlers/market-snapshots'),
  'market-match': () => require('../api-handlers/market-match'),
  'models': () => require('../api-handlers/models'),
  'opportunities': () => require('../api-handlers/opportunities'),
  'opportunity-scan': () => require('../api-handlers/opportunity-scan'),
  'scan-settings': () => require('../api-handlers/scan-settings'),
  'opportunity-history': () => require('../api-handlers/opportunity-history'),
  'performance': () => require('../api-handlers/performance'),
  'predictions': () => require('../api-handlers/predictions'),
  'paper-trades': () => require('../api-handlers/paper-trades'),
  'settle-prediction': () => require('../api-handlers/settle-prediction'),
  'settle-paper-trades': () => require('../api-handlers/settle-paper-trades'),
  'trade': () => require('../api-handlers/trade'),
  'venues': () => require('../api-handlers/venues'),
  'validation-report': () => require('../api-handlers/validation-report')
};

module.exports = async function handler(req, res) {
  const raw = req.query && req.query.route;
  const route = Array.isArray(raw) ? raw[0] : raw;
  const name = String(route || '').replace(/^\/+|\/+$/g, '').split('/')[0];
  const load = handlers[name];
  if (!load) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).json({ ok: false, error: 'Unknown API endpoint.' });
  }
  try {
    const target = load();
    return await target(req, res);
  } catch (error) {
    console.error('API handler failed:', name, error && error.stack ? error.stack : error);
    if (res.headersSent) return;
    return res.status(500).json({ ok: false, error: 'API handler unavailable.', route: name });
  }
};
