'use strict';

const { query } = require('../lib/db');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST.' });
  }
  const secret = process.env.ELITEODDS_ADMIN_KEY;
  if (!secret || req.headers['x-admin-key'] !== secret) {
    return res.status(401).json({ ok: false, error: 'Unauthorized.' });
  }
  const body = req.body || {};
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0 || typeof body.outcome !== 'boolean') {
    return res.status(400).json({ ok: false, error: 'Provide a valid prediction id and boolean outcome.' });
  }
  try {
    const closing = body.closingMarketProbability == null ? null : Number(body.closingMarketProbability);
    const netReturn = body.netReturnUnits == null ? null : Number(body.netReturnUnits);
    const stake = body.stakeUnits == null ? null : Number(body.stakeUnits);
    if ((closing != null && (!Number.isFinite(closing) || closing < 0 || closing > 1)) || (netReturn != null && !Number.isFinite(netReturn)) || (stake != null && (!Number.isFinite(stake) || stake <= 0)))
      return res.status(400).json({ ok: false, error: 'closingMarketProbability must be 0–1 and netReturnUnits must be numeric.' });
    const result = await query(
      `UPDATE prediction_records SET outcome=$1, actual_value=$2, closing_market_probability=$3, net_return_units=$4, stake_units=COALESCE($5,stake_units), settled_at=NOW()
       WHERE id=$6 AND outcome IS NULL RETURNING id, outcome, closing_market_probability AS "closingMarketProbability", net_return_units AS "netReturnUnits", settled_at`,
      [body.outcome, body.actualValue == null ? null : Number(body.actualValue), closing, netReturn, stake, id]
    );
    if (!result.rowCount) return res.status(404).json({ ok: false, error: 'Open prediction not found.' });
    return res.status(200).json({ ok: true, prediction: result.rows[0] });
  } catch (err) {
    return res.status(503).json({ ok: false, error: 'Could not settle prediction. Check database setup.' });
  }
};
