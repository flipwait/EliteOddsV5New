'use strict';
const { getPool } = require('../lib/db');
const { getUser } = require('../lib/auth');
const { finalResultForEvent } = require('../lib/espn');
const { teamMatches } = require('../lib/oddsMatch');
const SPORT_LEAGUE={nba:'nba',nfl:'nfl',nhl:'nhl',cbb:'cbb',cfb:'cfb'};
function sameTeam(a,b){const x=String(a||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').trim(),y=String(b||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').trim();return teamMatches(x,y)||(x.length>=4&&y.startsWith(x+' '))||(y.length>=4&&x.startsWith(y+' '));}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST only.'});
 try{const user=await getUser(req);if(!user)return res.status(401).json({ok:false,error:'Sign in required.'});
  const client=await getPool().connect();
  try{
   const rows=await client.query(`SELECT id,sport,event_label,selection,market_type,event_start_at,created_at,stake_usd,decimal_odds FROM paper_trade_records WHERE user_id=$1 AND status='open' AND market_type='moneyline' ORDER BY created_at ASC LIMIT 50`,[user.id]);
   const result={checked:rows.rows.length,settled:0,stillOpen:0,skipped:0,items:[]};
   for(const t of rows.rows){
    const league=SPORT_LEAGUE[t.sport];if(!league){result.skipped++;continue;}
    let final=null;try{final=await finalResultForEvent(league,t.event_label,{startTime:t.event_start_at||null,loggedAt:t.created_at});}catch(_){final=null;}
    if(!final||!final.completed){result.stillOpen++;result.items.push({id:t.id,status:'awaiting_verified_final',reason:final&&final.error||'No unambiguous final score found; postponed/in-progress/ambiguous games remain open.'});continue;}
    const pick=String(t.selection||'').replace(/\s+to win$/i,'').trim();
    const isParticipant=sameTeam(pick,final.homeName)||sameTeam(pick,final.awayName);
    if(!isParticipant){result.stillOpen++;result.items.push({id:t.id,status:'review',reason:'Selection could not be matched to the confirmed event participants.'});continue;}
    const isPush=Number(final.homeScore)===Number(final.awayScore);
    const won=!isPush&&sameTeam(pick,final.winnerName);
    const outcome=isPush?'push':won?'win':'loss',stake=Number(t.stake_usd),odds=Number(t.decimal_odds),payout=outcome==='win'?Number((stake*odds).toFixed(2)):outcome==='push'?Number(stake.toFixed(2)):0,pnl=Number((payout-stake).toFixed(2));
    await client.query('BEGIN');
    try{
     const locked=await client.query('SELECT status FROM paper_trade_records WHERE id=$1 AND user_id=$2 FOR UPDATE',[t.id,user.id]);
     if(!locked.rows[0]||locked.rows[0].status!=='open'){await client.query('ROLLBACK');continue;}
     await client.query(`UPDATE paper_trade_records SET status='settled',outcome=$1,payout_usd=$2,pnl_usd=$3,settled_at=NOW(),settlement_source='ESPN verified final score',settlement_checked_at=NOW() WHERE id=$4 AND user_id=$5 AND status='open'`,[outcome,payout,pnl,t.id,user.id]);
     await client.query(`INSERT INTO paper_trade_audit(trade_id,user_id,action,previous_state,new_state,reason) VALUES($1,$2,'settled',$3::jsonb,$4::jsonb,$5)`,[t.id,user.id,JSON.stringify({status:'open'}),JSON.stringify({status:'settled',outcome,payoutUsd:payout,pnlUsd:pnl,final}), 'Automatic settlement from ESPN final score']);
     await client.query('COMMIT');result.settled++;result.items.push({id:t.id,status:'settled',outcome,finalScore:`${final.awayName} ${final.awayScore} - ${final.homeName} ${final.homeScore}`,source:'ESPN'});
    }catch(e){await client.query('ROLLBACK');throw e;}
   }
   return res.status(200).json({ok:true,...result,note:'Only moneyline paper trades with an unambiguous ESPN final score are auto-settled. Postponed, in-progress, stale or ambiguous events remain open. Other markets require market-specific settlement logic.'});
  }finally{client.release();}
 }catch(e){return res.status(503).json({ok:false,error:'Verified paper settlement check failed.',detail:e.message});}
};
