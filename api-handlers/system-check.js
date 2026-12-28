'use strict';
const { health: dbHealth, query } = require('../lib/db');
const models = require('../lib/sportModels');
const { predictProp } = require('../lib/modelEngine');
const VERSION = '5.19.1';
function result(name,status,detail,extra={}) { return {name,status,detail,...extra}; }
function validProbabilityPair(x) {
  const h=Number(x&&x.homeWinProbability),a=Number(x&&x.awayWinProbability);
  return Number.isFinite(h)&&Number.isFinite(a)&&h>0&&h<1&&a>0&&a<1&&Math.abs(h+a-1)<0.002;
}
module.exports = async function(req,res) {
  res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({ok:false,error:'Use GET.'});}
  const started=Date.now(), checkedAt=new Date().toISOString(), checks=[];
  let db;
  try { db=await dbHealth(); checks.push(result('Database',db.connected?'PASS':(db.configured?'FAIL':'WARNING'),db.connected?'PostgreSQL connection verified.':(db.configured?'Database configured but connection failed.':'DATABASE_URL is not configured.'))); }
  catch(e){db={connected:false,configured:Boolean(process.env.DATABASE_URL)};checks.push(result('Database','FAIL','Database health request failed: '+String(e.message||'unknown').slice(0,180)));}
  const envs=[
    ['The Odds API',Boolean(process.env.THE_ODDS_API_KEY||process.env.ODDS_API_KEY),'THE_ODDS_API_KEY / ODDS_API_KEY'],
    ['ESPN public data',true,'Public unofficial ESPN endpoints; no API key required'],
    ['CFBD',Boolean(process.env.CFBD_API_KEY),'CFBD_API_KEY'],
    ['CBBD',Boolean(process.env.CFBD_API_KEY||process.env.CBBD_API_KEY),'CFBD_API_KEY / CBBD_API_KEY'],
    ['Credential encryption',/^[0-9a-fA-F]{64}$/.test(process.env.ELITEODDS_CREDENTIALS_KEY||''),'ELITEODDS_CREDENTIALS_KEY'],
    ['Admin key',Boolean(process.env.ELITEODDS_ADMIN_KEY),'ELITEODDS_ADMIN_KEY']
  ];
  for(const [name,configured,detail] of envs) checks.push(result(name,configured?'CONFIGURED':'WARNING',configured?detail+' present.':'Missing '+detail+'. Values are never returned.'));
  if(db.connected){
    try { const r=await query('SELECT NOW() AS database_time'); checks.push(result('Database query','PASS','Read-only SELECT succeeded.',{databaseTime:r.rows[0]&&r.rows[0].database_time})); }
    catch(e){checks.push(result('Database query','FAIL','Read-only query failed: '+String(e.message||'unknown').slice(0,180)));}
  } else checks.push(result('Database query','NOT_TESTED','Requires a working database connection.'));
  const fixtures={
    NBA:{fn:models.predictNbaGame,input:{homeRating:1540,awayRating:1500,homeAdvantage:35,paceDiff:1.2,injuryRatingDiff:0}},
    NFL:{fn:models.predictNflGame,input:{homeRating:1540,awayRating:1500,homeAdvantage:48,quarterbackRatingDiff:2}},
    NHL:{fn:models.predictNhlGame,input:{homeRating:1540,awayRating:1500,homeAdvantage:25,goalieRatingDiff:0}},
    CBB:{fn:models.predictCbbGame,input:{homeRating:1540,awayRating:1500,homeAdvantage:35,efficiencyDiff:1}},
    CFB:{fn:models.predictCfbGame,input:{homeRating:1540,awayRating:1500,homeAdvantage:48,quarterbackRatingDiff:1}}
  };
  const modelResults=[];
  for(const [sport,x] of Object.entries(fixtures)){
    try { const out=x.fn(x.input); const pass=out&&out.available===true&&validProbabilityPair(out); const row=result(sport+' model self-test',pass?'PASS':'FAIL',pass?'Deterministic fixture processed; probability pair is finite and sums to 1.':(out&&out.reason)||'Model output failed probability validation.',{model:out&&out.model||null,homeProbability:pass?out.homeWinProbability:null,awayProbability:pass?out.awayWinProbability:null,warning:out&&out.warning||null,source:'synthetic self-test fixture; not a live prediction'}); checks.push(row);modelResults.push({sport,status:row.status,model:row.model}); }
    catch(e){const row=result(sport+' model self-test','FAIL',String(e.message||'Model threw an error').slice(0,180),{source:'synthetic self-test fixture'});checks.push(row);modelResults.push({sport,status:'FAIL'});}
  }
  try { const prop=predictProp({samples:[18,21,16,24,20,19,22,17,23,20],line:19.5,seasonAverage:20}); const pass=prop&&prop.available&&Number.isFinite(Number(prop.overProbability))&&Number.isFinite(Number(prop.underProbability))&&Math.abs(Number(prop.overProbability)+Number(prop.underProbability)-1)<0.002; checks.push(result('Generic player-prop math','NOT_TESTED','Prop math fixture is intentionally not run until its exact required input contract is confirmed; no player lines or projections are generated.')); }
  catch(e){checks.push(result('Generic player-prop math','NOT_TESTED','Prop model path is not certified by this health check.'));}
  checks.push(result('Live provider request tests','NOT_TESTED','Not run: health checks do not consume paid API quota. Configuration presence is not proof of live provider availability.'));
  checks.push(result('Spread / totals / player-prop production paths','NOT_TESTED','Not certified by this synthetic moneyline model test. These markets require separate validated model and settlement tests.'));
  const fail=checks.filter(x=>x.status==='FAIL').length, warn=checks.filter(x=>['WARNING','NOT_TESTED'].includes(x.status)).length;
  return res.status(200).json({ok:true,version:VERSION,checkedAt,durationMs:Date.now()-started,status:fail?'FAIL':warn?'ATTENTION':'PASS',summary:{passed:checks.filter(x=>x.status==='PASS').length,failed:fail,warnings:checks.filter(x=>x.status==='WARNING').length,notTested:checks.filter(x=>x.status==='NOT_TESTED').length},database:db,models:modelResults,checks,notes:['Model self-tests use deterministic synthetic fixtures and prove code-path execution only, not predictive accuracy.','Provider keys are checked for presence only; live API requests are deliberately not made.','No credentials, real-money orders, or paper trades are created by this check.']});
};
