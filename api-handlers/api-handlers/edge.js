'use strict';
const { calculateEdge } = require('../lib/marketMath');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST with model probability and market odds.' });
  }
  try {
    const result = calculateEdge(req.body || {});
    return res.status(200).json({ ok: true, evaluation: result });
  } catch (error) {
    return res.status(400).json({ ok: false, error: error.message });
  }
};
