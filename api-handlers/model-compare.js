'use strict';
const { compareModels } = require('../lib/intelligence');
module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'Use POST.' }); }
  const models = req.body && req.body.models;
  if (!Array.isArray(models) || models.length > 20) return res.status(400).json({ ok: false, error: 'models must be an array of up to 20 entries.' });
  return res.status(200).json({ ok: true, comparison: compareModels(models) });
};
