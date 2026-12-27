'use strict';
const { query, getPool } = require('../lib/db');
const { getUser } = require('../lib/auth');
const SPORTS = new Set(['nba','nfl','nhl','cbb','cfb']);
const VENUES = new Set(['sportsbook','polymarket_us','kalshi','manual']);
const MARKETS = new Set(['moneyline','spread','total','player_prop','event_contract','other']);
const round = (n, places=4) => Number(Number(n).toFixed(places));
function calculate(modelProbability, decimalOdds, stakeUsd) {
  const marketProbability = 1 / decimalOdds;
  return {
    marketProbability: round(marketProbability, 6),
    edgePp: round((modelProbability - marketProbability) * 100, 3),
    expectedValuePct: round((modelProbability * decimalOdds - 1) * 100, 3),
    potentialPayoutUsd: round(stakeUsd * decimalOdds, 2),
    potentialProfitUsd: round(stakeUsd * (decimalOdds - 1), 2)
  };
}
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET','POST'].includes(req.method)) return res.status(405).json({ok:false,error:'GET or POST only.'});
  try {
    const user = await getUser(req);
    if (!user) return res.status(401).json({ok:false,error:'Sign in required.'});
    if (req.method === 'GET') {
      const sport = String(req.query?.sport || '').toLowerCase();
      const status = String(req.query?.status || 'all').toLowerCase();
      const limit = Math.max(1, Math.min(100, Number(req.query?.limit) || 50));
      if (sport && !SPORTS.has(sport)) return res.status(400).json({ok:false,error:'Unsupported sport filter.'});
      if (!['all','open','settled'].includes(status)) return res.status(400).json({ok:false,error:'Status must be all, open, or settled.'});
      const [rows, summary] = await Promise.all([
        query(`SELECT id,sport,event_id AS "eventId",event_label AS "eventLabel",market_type AS "marketType",
          selection,venue,model_probability AS "modelProbability",market_probability AS "marketProbability",
          decimal_odds AS "decimalOdds",edge_pp AS "edgePp",expected_value_pct AS "expectedValuePct",
          stake_usd AS "stakeUsd",potential_payout_usd AS "potentialPayoutUsd",status,outcome,
          payout_usd AS "payoutUsd",pnl_usd AS "pnlUsd",data_quality AS "dataQuality",source,
          created_at AS "createdAt",settled_at AS "settledAt"
          FROM paper_trade_records WHERE user_id=$1 AND ($2='' OR sport=$2)
          AND ($3='all' OR ($3='open' AND status='open') OR ($3='settled' AND status='settled'))
          ORDER BY created_at DESC LIMIT $4`, [user.id,sport,status,limit]),
        query(`SELECT COUNT(*)::int AS total,
          COUNT(*) FILTER(WHERE status='open')::int AS open,
          COUNT(*) FILTER(WHERE status='settled')::int AS settled,
          COALESCE(SUM(stake_usd) FILTER(WHERE status='open'),0)::numeric AS open_stake,
          COALESCE(SUM(pnl_usd) FILTER(WHERE status='settled'),0)::numeric AS realized_pnl,
          COUNT(*) FILTER(WHERE status='settled' AND outcome='win')::int AS wins,
          COUNT(*) FILTER(WHERE status='settled' AND outcome='loss')::int AS losses
          FROM paper_trade_records WHERE user_id=$1`, [user.id])
      ]);
      const s=summary.rows[0];
      return res.status(200).json({ok:true,count:rows.rows.length,trades:rows.rows,summary:{total:s.total,open:s.open,settled:s.settled,
        openStakeUsd:Number(s.open_stake),realizedPnlUsd:Number(s.realized_pnl),wins:s.wins,losses:s.losses,
        winRate:(Number(s.wins)+Number(s.losses))?round(Number(s.wins)/(Number(s.wins)+Number(s.losses)),4):null},
        note:'Paper-only simulations. Market probability is raw implied probability (1 / decimal odds), not no-vig. Model inputs are operator-supplied and are not validated betting recommendations.'});
    }
    const body = req.body && typeof req.body==='object' ? req.body : {};
    if (String(body.action||'').toLowerCase()==='settle') {
      const id=Number(body.id), outcome=String(body.outcome||'').toLowerCase();
      if (!Number.isSafeInteger(id)||id<1||!['win','loss','push'].includes(outcome)) return res.status(400).json({ok:false,error:'Provide a valid trade id and outcome: win, loss, or push.'});
      const client=await getPool().connect();
      try {
        await client.query('BEGIN');
        const found=await client.query('SELECT id,stake_usd,decimal_odds,status FROM paper_trade_records WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,user.id]);
        if (!found.rows[0]) { await client.query('ROLLBACK'); return res.status(404).json({ok:false,error:'Paper trade not found.'}); }
        const trade=found.rows[0];
        if (trade.status!=='open') { await client.query('ROLLBACK'); return res.status(409).json({ok:false,error:'This paper trade is already settled.'}); }
        const stake=Number(trade.stake_usd), odds=Number(trade.decimal_odds);
        const payout=outcome==='win'?round(stake*odds,2):outcome==='push'?round(stake,2):0;
        const pnl=round(payout-stake,2);
        const updated=await client.query(`UPDATE paper_trade_records SET status='settled',outcome=$3,payout_usd=$4,pnl_usd=$5,settled_at=NOW()
          WHERE id=$1 AND user_id=$2 AND status='open' RETURNING id,status,outcome,payout_usd AS "payoutUsd",pnl_usd AS "pnlUsd",settled_at AS "settledAt"`,[id,user.id,outcome,payout,pnl]);
        await client.query(`INSERT INTO paper_trade_audit(trade_id,user_id,action,previous_state,new_state,reason) VALUES($1,$2,'settled',$3::jsonb,$4::jsonb,$5)`,[id,user.id,JSON.stringify({status:'open'}),JSON.stringify({status:'settled',outcome,payoutUsd:payout,pnlUsd:pnl}),'User-confirmed manual settlement']);
        await client.query('COMMIT');
        return res.status(200).json({ok:true,trade:updated.rows[0],note:'Manually settled paper result. Use verified final scores before treating it as model-validation data.'});
      } catch(e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
    }
    if (String(body.action||'').toLowerCase()==='correct') {
      const id=Number(body.id), outcome=String(body.outcome||'').toLowerCase(), reason=String(body.reason||'').trim().slice(0,500);
      if(!Number.isSafeInteger(id)||id<1||!['win','loss','push'].includes(outcome)||reason.length<8)
        return res.status(400).json({ok:false,error:'Provide trade id, corrected outcome (win/loss/push), and a correction reason of at least 8 characters.'});
      const client=await getPool().connect();
      try{
        await client.query('BEGIN');
        const found=await client.query('SELECT * FROM paper_trade_records WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,user.id]);
        if(!found.rows[0]){await client.query('ROLLBACK');return res.status(404).json({ok:false,error:'Paper trade not found.'});}
        const old=found.rows[0];
        if(old.status!=='settled'){await client.query('ROLLBACK');return res.status(409).json({ok:false,error:'Only an already-settled trade can be corrected.'});}
        const stake=Number(old.stake_usd),odds=Number(old.decimal_odds),payout=outcome==='win'?round(stake*odds,2):outcome==='push'?round(stake,2):0,pnl=round(payout-stake,2);
        const upd=await client.query(`UPDATE paper_trade_records SET outcome=$1,payout_usd=$2,pnl_usd=$3,settled_at=NOW() WHERE id=$4 AND user_id=$5 RETURNING id,status,outcome,payout_usd AS "payoutUsd",pnl_usd AS "pnlUsd",settled_at AS "settledAt"`,[outcome,payout,pnl,id,user.id]);
        await client.query(`INSERT INTO paper_trade_audit(trade_id,user_id,action,previous_state,new_state,reason) VALUES($1,$2,'corrected',$3::jsonb,$4::jsonb,$5)`,[id,user.id,JSON.stringify({outcome:old.outcome,payoutUsd:old.payout_usd,pnlUsd:old.pnl_usd}),JSON.stringify({outcome,payoutUsd:payout,pnlUsd:pnl}),reason]);
        await client.query('COMMIT');return res.status(200).json({ok:true,trade:upd.rows[0],corrected:true,note:'Correction recorded in the paper-trade audit trail.'});
      }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
    }
    const sport=String(body.sport||'').toLowerCase();
    const venue=String(body.venue||'manual').toLowerCase();
    const marketType=String(body.marketType||'moneyline').toLowerCase();
    const modelProbability=Number(body.modelProbability);
    const decimalOdds=Number(body.decimalOdds);
    const stakeUsd=Number(body.stakeUsd);
    const eventLabel=String(body.eventLabel||'').trim().slice(0,180);
    const selection=String(body.selection||'').trim().slice(0,120);
    const dataQuality=String(body.dataQuality||'unverified').toLowerCase();
    const source=String(body.source||'operator-entered test').trim().slice(0,160);
    if (!SPORTS.has(sport)) return res.status(400).json({ok:false,error:'Sport must be nba, nfl, nhl, cbb, or cfb.'});
    if (!VENUES.has(venue)||!MARKETS.has(marketType)) return res.status(400).json({ok:false,error:'Unsupported venue or market type.'});
    if (!eventLabel||!selection) return res.status(400).json({ok:false,error:'Event and selection are required.'});
    if (!Number.isFinite(modelProbability)||modelProbability<=0||modelProbability>=1) return res.status(400).json({ok:false,error:'Model probability must be between 0 and 1 (enter 0.56 for 56%).'});
    if (!Number.isFinite(decimalOdds)||decimalOdds<=1||decimalOdds>100) return res.status(400).json({ok:false,error:'Decimal odds must be greater than 1.00 and no more than 100.'});
    if (!Number.isFinite(stakeUsd)||stakeUsd<1||stakeUsd>500) return res.status(400).json({ok:false,error:'Paper stake must be between $1 and $500.'});
    if (!['verified','unverified','partial'].includes(dataQuality)) return res.status(400).json({ok:false,error:'Invalid data quality label.'});
    const math=calculate(modelProbability,decimalOdds,stakeUsd);
    const client=await getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[String(user.id)]);
      const cfg=await client.query('SELECT max_order_usd,max_daily_usd,max_open_positions FROM user_execution_settings WHERE user_id=$1',[user.id]);
      const limits=cfg.rows[0]||{max_order_usd:10,max_daily_usd:25,max_open_positions:2};
      const open=await client.query(`SELECT COUNT(*)::int AS n FROM paper_trade_records WHERE user_id=$1 AND status='open'`,[user.id]);
      const daily=await client.query(`SELECT COALESCE(SUM(stake_usd),0)::numeric AS used FROM paper_trade_records WHERE user_id=$1 AND created_at>=date_trunc('day',NOW())`,[user.id]);
      const used=Number(daily.rows[0].used);
      if (stakeUsd>Number(limits.max_order_usd)) { await client.query('ROLLBACK'); return res.status(400).json({ok:false,error:'Stake exceeds your per-order paper limit of $'+Number(limits.max_order_usd).toFixed(2)+'.'}); }
      if (used+stakeUsd>Number(limits.max_daily_usd)) { await client.query('ROLLBACK'); return res.status(400).json({ok:false,error:'Stake would exceed your daily paper limit. Used today: $'+used.toFixed(2)+'.'}); }
      if (Number(open.rows[0].n)>=Number(limits.max_open_positions)) { await client.query('ROLLBACK'); return res.status(400).json({ok:false,error:'Maximum open paper positions reached. Settle an open position first.'}); }
      if(body.eventId){
        const duplicate=await client.query(`SELECT id FROM paper_trade_records WHERE user_id=$1 AND sport=$2 AND ((event_id IS NOT DISTINCT FROM $3 AND $3 IS NOT NULL) OR lower(event_label)=lower($4)) AND market_type=$5 AND lower(selection)=lower($6) AND status='open' LIMIT 1`,[user.id,sport,body.eventId?String(body.eventId).slice(0,180):null,eventLabel,marketType,selection]);
        if(duplicate.rowCount){await client.query('ROLLBACK');return res.status(409).json({ok:false,error:'Duplicate open paper pick blocked for this event, market and selection.',existingTradeId:duplicate.rows[0].id});}
      }
      const inserted=await client.query(`INSERT INTO paper_trade_records
        (user_id,sport,event_id,event_label,market_type,selection,venue,model_probability,market_probability,decimal_odds,edge_pp,expected_value_pct,stake_usd,potential_payout_usd,status,data_quality,source,metadata,event_start_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'open',$15,$16,$17::jsonb,$18)
        RETURNING id,sport,event_label AS "eventLabel",selection,venue,model_probability AS "modelProbability",market_probability AS "marketProbability",
        decimal_odds AS "decimalOdds",edge_pp AS "edgePp",expected_value_pct AS "expectedValuePct",stake_usd AS "stakeUsd",
        potential_payout_usd AS "potentialPayoutUsd",status,data_quality AS "dataQuality",source,created_at AS "createdAt"`,
        [user.id,sport,body.eventId?String(body.eventId).slice(0,180):null,eventLabel,marketType,selection,venue,modelProbability,math.marketProbability,decimalOdds,math.edgePp,math.expectedValuePct,stakeUsd,math.potentialPayoutUsd,dataQuality,source,JSON.stringify({operatorEntered:true,grade:String(body.grade||'REVIEW').slice(0,32),note:String(body.note||'').slice(0,500)}),body.eventStartAt||null]);
      await client.query(`INSERT INTO paper_trade_audit(trade_id,user_id,action,new_state,reason) VALUES($1,$2,'created',$3::jsonb,'Paper trade created')`,[inserted.rows[0].id,user.id,JSON.stringify({sport,eventLabel,marketType,selection,stakeUsd,decimalOdds,modelProbability})]);
      await client.query('COMMIT');
      return res.status(201).json({ok:true,trade:inserted.rows[0],calculation:math,mode:'paper',liveExecutionAvailable:false,
        note:'Paper trade recorded only. No exchange order was submitted. Market probability is raw implied probability, not no-vig. Inputs are not independently validated.'});
    } catch(e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  } catch(err) {
    console.error('[paper-trades]',err&&err.message);
    return res.status(503).json({ok:false,error:'Paper trading requires Neon, authentication, and migration 007. No trade was recorded.'});
  }
};

module.exports.calculate = calculate;
