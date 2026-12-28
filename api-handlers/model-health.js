'use strict';
const { query, health } = require('../lib/db');
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({ok:false,error:'Use GET.'});}
  const database=await health();
  if(!database.configured||!database.connected)return res.status(200).json({ok:true,status:'setup_required',database,checks:[{name:'Database',status:'needs_setup',detail:'Configure DATABASE_URL and apply migrations 001–003.'}],metrics:null});
  try{
    const [pred,market,injury,opp,drift]=await Promise.all([
      query(`SELECT COUNT(*)::int AS total,COUNT(*) FILTER(WHERE outcome IS NOT NULL)::int AS settled,
        COUNT(*) FILTER(WHERE outcome IS NOT NULL AND record_origin='automated_scan' AND validation_eligible=TRUE)::int AS eligible_settled,
        AVG(CASE WHEN outcome IS NOT NULL AND model_probability IS NOT NULL AND record_origin='automated_scan' AND validation_eligible=TRUE THEN POWER(model_probability-CASE WHEN outcome THEN 1 ELSE 0 END,2) END) AS brier,
        MAX(generated_at) AS latest FROM prediction_records`),
      query(`SELECT MAX(captured_at) AS latest,COUNT(*)::int AS total FROM market_snapshots`),
      query(`SELECT MAX(captured_at) AS latest,COUNT(*)::int AS total FROM injury_snapshots`),
      query(`SELECT COUNT(*) FILTER(WHERE status='active')::int AS active,COUNT(*) FILTER(WHERE status='review')::int AS review,
        COUNT(*) FILTER(WHERE status='no_bet')::int AS no_bet FROM elite_opportunities`),
      query(`WITH one_per_event AS (SELECT DISTINCT ON (sport,model_name,market_type,event_id) sport,model_name,market_type,event_id,model_probability,outcome,settled_at FROM prediction_records WHERE outcome IS NOT NULL AND model_probability IS NOT NULL AND record_origin='automated_scan' AND validation_eligible=TRUE AND event_id IS NOT NULL ORDER BY sport,model_name,market_type,event_id,generated_at ASC),
        ranked AS (SELECT model_probability,outcome,ROW_NUMBER() OVER(ORDER BY settled_at DESC) AS rn FROM one_per_event),
        cohorts AS (SELECT CASE WHEN rn<=30 THEN 'recent' ELSE 'prior' END AS cohort,
          AVG(POWER(model_probability-CASE WHEN outcome THEN 1 ELSE 0 END,2)) AS brier,COUNT(*)::int AS n
          FROM ranked WHERE rn<=60 GROUP BY 1) SELECT cohort,brier,n FROM cohorts`)
    ]);
    const p=pred.rows[0],m=market.rows[0],i=injury.rows[0],o=opp.rows[0];
    const recent=drift.rows.find(x=>x.cohort==='recent'),prior=drift.rows.find(x=>x.cohort==='prior');
    const driftDelta=recent&&prior&&Number(recent.n)>=20&&Number(prior.n)>=20?Number(recent.brier)-Number(prior.brier):null;
    function age(t){return t?Math.round((Date.now()-new Date(t).getTime())/60000):null;}
    const ma=age(m.latest),ia=age(i.latest),pa=age(p.latest);
    const checks=[{name:'Database',status:'healthy',detail:'PostgreSQL connected.'},
      {name:'Prediction history',status:Number(p.total)>0?'healthy':'needs_data',detail:`${p.total} saved · ${p.settled} settled · latest ${pa==null?'not available':pa+' min ago'}.`},
      {name:'Probability calibration',status:Number(p.eligible_settled)>=30&&p.brier!=null?'measured':'insufficient_sample',detail:`Brier score ${p.brier==null?'not available':Number(p.brier).toFixed(3)}; ${p.eligible_settled||0} eligible unique-event records settled.`},
      {name:'Recent model drift',status:driftDelta==null?'insufficient_sample':driftDelta>=0.05?'drift_detected':'stable',detail:driftDelta==null?'Need at least 20 recent and 20 prior settled predictions with probabilities.':`Recent Brier change versus prior cohort: ${(driftDelta*100).toFixed(1)} points.`},
      {name:'Market snapshots',status:ma==null?'no_data':ma<=15?'fresh':ma<=60?'aging':'stale',detail:ma==null?'No stored market snapshots.':`Latest market snapshot ${ma} min ago.`},
      {name:'Injury snapshots',status:ia==null?'no_data':ia<=60?'fresh':ia<=360?'aging':'stale',detail:ia==null?'No stored injury snapshots.':`Latest injury snapshot ${ia} min ago.`}];
    const warning=checks.some(c=>['needs_data','insufficient_sample','aging','stale','no_data','drift_detected'].includes(c.status));
    return res.status(200).json({ok:true,status:warning?'attention':'healthy',database,checks,metrics:{predictions:Number(p.total),settled:Number(p.settled),eligibleSettled:Number(p.eligible_settled||0),brierScore:p.brier==null?null:Number(p.brier),latestPredictionAt:p.latest,
      marketSnapshots:Number(m.total),latestMarketAt:m.latest,injurySnapshots:Number(i.total),latestInjuryAt:i.latest,modelDriftBrier:driftDelta,opportunities:{active:Number(o.active),review:Number(o.review),noBet:Number(o.no_bet)}}});
  }catch(e){return res.status(503).json({ok:false,status:'error',error:'Model health checks require migration 003_analytics.sql and existing migrations.'});}
};
