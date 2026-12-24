'use strict';
const { query } = require('../lib/db');
const GRADES = new Set(['A / ELITE', 'B / GOOD', 'REVIEW', 'NO BET']);
const STATUSES = new Set(['active', 'review', 'no_bet', 'expired', 'settled', 'withdrawn']);
const SMART = new Set(['CONFIRMS', 'CONFLICTS', 'NEUTRAL']);
function n(v) { if (v === '' || v == null) return null; const x = Number(v); return Number.isFinite(x) ? x : null; }
function admin(req) { return !!process.env.ELITEODDS_ADMIN_KEY && req.headers['x-admin-key'] === process.env.ELITEODDS_ADMIN_KEY; }
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'GET') {
    try {
      await query(`WITH candidates AS (SELECT id,status FROM elite_opportunities WHERE status IN ('active','review') AND expires_at IS NOT NULL AND expires_at <= NOW()),
        expired AS (UPDATE elite_opportunities e SET status='expired',updated_at=NOW() FROM candidates c WHERE e.id=c.id
          RETURNING e.id,c.status AS previous_status)
        INSERT INTO opportunity_history (opportunity_id,action,previous_status,new_status,detail)
        SELECT id,'expire',previous_status,'expired','{}'::jsonb FROM expired`);
      const q = req.query || {};
      const status = String(q.status || 'active').toLowerCase();
      const sport = String(q.sport || '').toLowerCase();
      const limit = Math.max(1, Math.min(200, Number(q.limit) || 100));
      const rows = await query(
        `SELECT id, opportunity_key AS "opportunityKey", sport, market_type AS "marketType", event_id AS "eventId",
          event_name AS "eventName", subject, selection, grade, score, model_probability AS "modelProbability",
          market_probability AS "marketProbability", edge_pp AS "edgePp", market_price AS "marketPrice",
          closing_market_probability AS "closingMarketProbability", smart_money AS "smartMoney", data_quality AS "dataQuality",
          source, status, outcome, net_return_units AS "netReturnUnits", explanation, expires_at AS "expiresAt",
          created_at AS "createdAt", updated_at AS "updatedAt", settled_at AS "settledAt"
         FROM elite_opportunities WHERE ($1='all' OR status=$1) AND ($2='' OR lower(sport)=$2)
         ORDER BY created_at DESC LIMIT $3`, [status, sport, limit]);
      return res.status(200).json({ ok: true, count: rows.rows.length, opportunities: rows.rows });
    } catch (e) {
      return res.status(503).json({ ok: false, error: 'Opportunity feed requires PostgreSQL and migration 003_analytics.sql.' });
    }
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ ok: false, error: 'Use GET or authenticated POST.' }); }
  if (!admin(req)) return res.status(401).json({ ok: false, error: 'Unauthorized. Admin key required.' });
  const b = req.body || {};
  const action = String(b.action || 'publish').toLowerCase();
  try {
    if (action === 'publish') {
      const grade = String(b.grade || 'REVIEW').toUpperCase().replace('A / ELITE','A / ELITE').replace('B / GOOD','B / GOOD');
      const smart = String(b.smartMoney || 'NEUTRAL').toUpperCase();
      const model = n(b.modelProbability), market = n(b.marketProbability);
      if (!b.opportunityKey || !b.sport || !b.marketType || !b.selection || !GRADES.has(grade) || !SMART.has(smart))
        return res.status(400).json({ ok: false, error: 'Required: opportunityKey, sport, marketType, selection and a valid grade/smartMoney value.' });
      if ((model != null && (model < 0 || model > 1)) || (market != null && (market < 0 || market > 1)) || (n(b.stakeUnits) != null && n(b.stakeUnits) <= 0))
        return res.status(400).json({ ok: false, error: 'Probabilities must be decimals between 0 and 1.' });
      const status = grade === 'NO BET' ? 'no_bet' : grade === 'REVIEW' ? 'review' : 'active';
      const edge = model == null || market == null ? null : Number(((model - market) * 100).toFixed(2));
      const existing = await query('SELECT id,status,grade,market_price,model_probability FROM elite_opportunities WHERE opportunity_key=$1',[String(b.opportunityKey)]);
      const result = await query(
        `INSERT INTO elite_opportunities (opportunity_key,sport,market_type,event_id,event_name,subject,selection,grade,score,
          model_probability,market_probability,edge_pp,market_price,smart_money,data_quality,source,status,explanation,expires_at,stake_units)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb,$19,$20)
         ON CONFLICT (opportunity_key) DO UPDATE SET grade=EXCLUDED.grade,score=EXCLUDED.score,model_probability=EXCLUDED.model_probability,
          market_probability=EXCLUDED.market_probability,edge_pp=EXCLUDED.edge_pp,market_price=EXCLUDED.market_price,
          smart_money=EXCLUDED.smart_money,data_quality=EXCLUDED.data_quality,status=EXCLUDED.status,
          explanation=EXCLUDED.explanation,expires_at=EXCLUDED.expires_at,stake_units=EXCLUDED.stake_units,updated_at=NOW()
         RETURNING id, opportunity_key AS "opportunityKey", grade, status, created_at AS "createdAt", updated_at AS "updatedAt"`,
        [String(b.opportunityKey),String(b.sport).toLowerCase(),String(b.marketType),b.eventId||null,b.eventName||null,b.subject||null,
          String(b.selection),grade,n(b.score),model,market,edge,n(b.marketPrice),smart,String(b.dataQuality||'unverified'),b.source||null,
          status,JSON.stringify(b.explanation||{}),b.expiresAt||null,n(b.stakeUnits)]);
      const op = result.rows[0];
      const prev = existing.rows[0];
      await query(`INSERT INTO opportunity_history (opportunity_id,action,previous_status,new_status,previous_grade,new_grade,previous_price,new_price,previous_model_probability,new_model_probability,detail)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,[op.id,prev?'update':'publish',prev&&prev.status,op.status,prev&&prev.grade,grade,prev&&prev.market_price,n(b.marketPrice),prev&&prev.model_probability,model,JSON.stringify({source:b.source||null})]);
      return res.status(201).json({ ok: true, opportunity: op });
    }
    const id = Number(b.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'A valid opportunity id is required.' });
    const current = await query('SELECT * FROM elite_opportunities WHERE id=$1',[id]);
    if (!current.rowCount) return res.status(404).json({ ok: false, error: 'Opportunity not found.' });
    const old = current.rows[0];
    if (action === 'update') {
      const grade = b.grade == null ? old.grade : String(b.grade).toUpperCase();
      const smart = b.smartMoney == null ? old.smart_money : String(b.smartMoney).toUpperCase();
      if (!GRADES.has(grade) || !SMART.has(smart)) return res.status(400).json({ ok:false,error:'Invalid grade or Smart Money value.' });
      const price = b.marketPrice == null ? old.market_price : n(b.marketPrice);
      const model = b.modelProbability == null ? old.model_probability : n(b.modelProbability);
      const market = b.marketProbability == null ? old.market_probability : n(b.marketProbability);
      const status = b.status == null ? (grade==='NO BET'?'no_bet':grade==='REVIEW'?'review':'active') : String(b.status).toLowerCase();
      if (!STATUSES.has(status) || (model!=null&&(model<0||model>1)) || (market!=null&&(market<0||market>1)))
        return res.status(400).json({ok:false,error:'Invalid status or probability.'});
      const upd = await query(`UPDATE elite_opportunities SET grade=$1,score=$2,model_probability=$3,market_probability=$4,
        edge_pp=$5,market_price=$6,smart_money=$7,data_quality=$8,status=$9,explanation=$10::jsonb,updated_at=NOW() WHERE id=$11
        RETURNING id,status,grade,market_price AS "marketPrice",updated_at AS "updatedAt"`,
        [grade,b.score==null?old.score:n(b.score),model,market,model==null||market==null?null:Number(((model-market)*100).toFixed(2)),price,smart,
         b.dataQuality||old.data_quality,status,JSON.stringify(b.explanation||old.explanation||{}),id]);
      await query(`INSERT INTO opportunity_history (opportunity_id,action,previous_status,new_status,previous_grade,new_grade,previous_price,new_price,previous_model_probability,new_model_probability,detail)
        VALUES ($1,'update',$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,[id,old.status,status,old.grade,grade,old.market_price,price,old.model_probability,model,JSON.stringify({smartMoney:smart})]);
      return res.status(200).json({ok:true,opportunity:upd.rows[0]});
    }
    if (action === 'settle') {
      if (typeof b.outcome !== 'boolean') return res.status(400).json({ok:false,error:'outcome must be true or false.'});
      const pnl = n(b.netReturnUnits);
      const stake = n(b.stakeUnits);
      if (stake != null && stake <= 0) return res.status(400).json({ok:false,error:'stakeUnits must be greater than zero.'});
      const upd = await query(`UPDATE elite_opportunities SET status='settled',outcome=$1,net_return_units=$2,
        closing_market_probability=$3,stake_units=COALESCE($4,stake_units),settled_at=NOW(),updated_at=NOW() WHERE id=$5 RETURNING id,status,outcome,net_return_units AS "netReturnUnits",settled_at AS "settledAt"`,
        [b.outcome,pnl,n(b.closingMarketProbability),stake,id]);
      await query(`INSERT INTO opportunity_history (opportunity_id,action,previous_status,new_status,detail)
        VALUES ($1,'settle',$2,'settled',$3::jsonb)`,[id,old.status,JSON.stringify({outcome:b.outcome,netReturnUnits:pnl})]);
      return res.status(200).json({ok:true,opportunity:upd.rows[0]});
    }
    return res.status(400).json({ok:false,error:'action must be publish, update or settle.'});
  } catch (e) {
    return res.status(503).json({ ok: false, error: 'Could not save opportunity. Check database migration 003 and server logs.' });
  }
};
