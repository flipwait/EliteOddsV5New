'use strict';
const { health } = require('../lib/db');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Use GET.' });
  const status = await health();
  return res.status(status.connected || !status.configured ? 200 : 503).json({ ok: true, database: status });
};
