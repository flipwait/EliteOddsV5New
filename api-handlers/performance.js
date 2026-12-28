'use strict';
const { query } = require('../lib/db');
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({ok:false,error:'Use GET.'});}
  try{
    const sport=String(req.query&&req.query.sport||'').toLowerCase();
    const r=await query(`WITH eligible AS (SELECT DISTINCT ON (sport,model_name,market_type,event_id) * FROM prediction_records WHERE record_origin='automated_scan' AND validation_eligible=TRUE AND event_id IS NOT NULL ORDER BY sport,model_name,market_type,event_id,generated_at ASC) SELECT COUNT(*)::int AS settled,COUNT(*) FILTER(WHERE outcome=TRUE)::int AS wins,
      COUNT(*) FILTER(WHERE outcome=FALSE)::int AS losses,COUNT(*) FILTER(WHERE grade='A / ELITE')::int AS elite_count,
      COUNT(*) FILTER(WHERE grade='A / ELITE' AND outcome=TRUE)::int AS elite_wins,
      COUNT(*) FILTER(WHERE grade='B / GOOD')::int AS good_count,
      COUNT(*) FILTER(WHERE grade='B / GOOD' AND outcome=TRUE)::int AS good_wins,
      COUNT(*) FILTER(WHERE grade='REVIEW')::int AS review_count,COUNT(*) FILTER(WHERE grade='REVIEW' AND outcome=TRUE)::int AS review_wins,
      COUNT(*) FILTER(WHERE grade='NO BET')::int AS no_bet_count,COUNT(*) FILTER(WHERE grade='NO BET' AND outcome=TRUE)::int AS no_bet_wins,
      AVG(CASE WHEN model_probability IS NOT NULL THEN POWER(model_probability-CASE WHEN outcome THEN 1 ELSE 0 END,2) END) AS brier,
      SUM(net_return_units) AS net_units,COUNT(net_return_units)::int AS pnl_count,
      SUM(CASE WHEN net_return_units IS NOT NULL AND stake_units>0 THEN stake_units END) AS staked_units,
      SUM(CASE WHEN net_return_units IS NOT NULL AND stake_units>0 THEN net_return_units END) AS roi_net_units,
      COUNT(*) FILTER(WHERE net_return_units IS NOT NULL AND stake_units>0)::int AS roi_count,
      AVG(CASE WHEN closing_market_probability IS NOT NULL AND market_probability IS NOT NULL AND model_probability IS NOT NULL
        THEN CASE WHEN model_probability >= market_probability THEN closing_market_probability-market_probability ELSE market_probability-closing_market_probability END END) AS closing_line_value,
      COUNT(*) FILTER(WHERE closing_market_probability IS NOT NULL AND market_probability IS NOT NULL AND model_probability IS NOT NULL)::int AS clv_count
      FROM eligible WHERE outcome IS NOT NULL AND ($1='' OR lower(sport)=$1)`,[sport]);
    const o=await query(`SELECT COUNT(*)::int AS settled,COUNT(*) FILTER(WHERE outcome=TRUE)::int AS wins,
      COUNT(*) FILTER(WHERE outcome=FALSE)::int AS losses,COUNT(*) FILTER(WHERE grade='A / ELITE')::int AS elite_count,
      COUNT(*) FILTER(WHERE grade='A / ELITE' AND outcome=TRUE)::int AS elite_wins,
      COUNT(*) FILTER(WHERE grade='B / GOOD')::int AS good_count,
      COUNT(*) FILTER(WHERE grade='B / GOOD' AND outcome=TRUE)::int AS good_wins,
      COUNT(*) FILTER(WHERE grade='REVIEW')::int AS review_count,COUNT(*) FILTER(WHERE grade='REVIEW' AND outcome=TRUE)::int AS review_wins,
      COUNT(*) FILTER(WHERE grade='NO BET')::int AS no_bet_count,COUNT(*) FILTER(WHERE grade='NO BET' AND outcome=TRUE)::int AS no_bet_wins,
      AVG(CASE WHEN model_probability IS NOT NULL THEN POWER(model_probability-CASE WHEN outcome THEN 1 ELSE 0 END,2) END) AS brier,
      COUNT(*) FILTER(WHERE model_probability IS NOT NULL)::int AS brier_count,
      SUM(net_return_units) AS net_units,COUNT(net_return_units)::int AS pnl_count,
      SUM(CASE WHEN net_return_units IS NOT NULL AND stake_units>0 THEN stake_units END) AS staked_units,
      SUM(CASE WHEN net_return_units IS NOT NULL AND stake_units>0 THEN net_return_units END) AS roi_net_units,
      COUNT(*) FILTER(WHERE net_return_units IS NOT NULL AND stake_units>0)::int AS roi_count,
      AVG(CASE WHEN closing_market_probability IS NOT NULL AND market_probability IS NOT NULL AND model_probability IS NOT NULL
        THEN CASE WHEN model_probability >= market_probability THEN closing_market_probability-market_probability ELSE market_probability-closing_market_probability END END) AS closing_line_value,
      COUNT(*) FILTER(WHERE closing_market_probability IS NOT NULL AND market_probability IS NOT NULL AND model_probability IS NOT NULL)::int AS clv_count
      FROM elite_opportunities WHERE status='settled' AND ($1='' OR lower(sport)=$1)`,[sport]);
    const a=r.rows[0],b=o.rows[0];
    const settled=Number(a.settled||0)+Number(b.settled||0), wins=Number(a.wins||0)+Number(b.wins||0), losses=Number(a.losses||0)+Number(b.losses||0);
    const eliteN=Number(a.elite_count||0)+Number(b.elite_count||0),eliteW=Number(a.elite_wins||0)+Number(b.elite_wins||0);
    const goodN=Number(a.good_count||0)+Number(b.good_count||0),goodW=Number(a.good_wins||0)+Number(b.good_wins||0);
    const reviewN=Number(a.review_count||0)+Number(b.review_count||0),reviewW=Number(a.review_wins||0)+Number(b.review_wins||0);
    const noBetN=Number(a.no_bet_count||0)+Number(b.no_bet_count||0),noBetW=Number(a.no_bet_wins||0)+Number(b.no_bet_wins||0);
    const pnlCount=Number(a.pnl_count||0)+Number(b.pnl_count||0),net=Number(a.net_units||0)+Number(b.net_units||0);
    const staked=Number(a.staked_units||0)+Number(b.staked_units||0),roiCount=Number(a.roi_count||0)+Number(b.roi_count||0);
    const roiNet=Number(a.roi_net_units||0)+Number(b.roi_net_units||0);
    return res.status(200).json({ok:true,sport:sport||'all',source:'settled records only',summary:{settled,wins,losses,winRate:wins+losses?wins/(wins+losses):null,
      brierScore:(Number(a.brier_count||0)+Number(b.brier_count||0))?Number(((Number(a.brier||0)*Number(a.brier_count||0)+Number(b.brier||0)*Number(b.brier_count||0))/(Number(a.brier_count||0)+Number(b.brier_count||0))).toFixed(4)):null,netUnits:pnlCount?Number(net.toFixed(3)):null,recordsWithPnl:pnlCount,
      roi:roiCount&&staked>0?Number((roiNet/staked).toFixed(4)):null,recordsWithStakeAndReturn:roiCount,
      closingLineValue:(Number(a.clv_count||0)+Number(b.clv_count||0))?Number(((Number(a.closing_line_value||0)*Number(a.clv_count||0)+Number(b.closing_line_value||0)*Number(b.clv_count||0))/(Number(a.clv_count||0)+Number(b.clv_count||0))).toFixed(4)):null},byGrade:{'A / ELITE':{settled:eliteN,wins:eliteW,winRate:eliteN?eliteW/eliteN:null},'B / GOOD':{settled:goodN,wins:goodW,winRate:goodN?goodW/goodN:null},'REVIEW':{settled:reviewN,wins:reviewW,winRate:reviewN?reviewW/reviewN:null},'NO BET':{settled:noBetN,wins:noBetW,winRate:noBetN?noBetW/noBetN:null}},
      note:'Only explicitly settled records are counted. ROI requires complete stake and net-return records; no missing values are estimated.'});
  }catch(e){return res.status(503).json({ok:false,error:'Performance transparency requires PostgreSQL and migration 003_analytics.sql.'});}
};
