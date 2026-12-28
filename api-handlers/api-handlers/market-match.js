'use strict';
const { findMatchOdds } = require('../lib/oddsMatch');
function bodyOf(req) {
  let b=req.body;
  if (typeof b==='string') { try { b=JSON.parse(b); } catch (_) { b={}; } }
  if (Buffer.isBuffer(b)) { try { b=JSON.parse(b.toString('utf8')); } catch (_) { b={}; } }
  if (!b || typeof b!=='object' || Array.isArray(b)) return {};
  for (const k of ['body','data','payload']) {
    let v=b[k]; if(typeof v==='string'){try{v=JSON.parse(v)}catch(_){v=null}}
    if(v&&typeof v==='object'&&!Array.isArray(v)&&v.sport)return v;
  }
  return b;
}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST') return res.status(405).json({ok:false,error:'POST only.'});
 const b=bodyOf(req),sport=String(b.sport||'').toLowerCase(),homeTeam=String(b.homeTeam||'').trim(),awayTeam=String(b.awayTeam||'').trim();
 if(!['nba','nfl','nhl','cbb','cfb'].includes(sport)||!homeTeam||!awayTeam) return res.status(400).json({ok:false,error:'Provide sport (nba, nfl, nhl, cbb, or cfb), homeTeam, and awayTeam.'});
 try { const market=await findMatchOdds(sport,homeTeam,awayTeam,{commenceTime:b.commenceTime||b.eventTime||null}); return res.status(200).json({ok:true,provider:'The Odds API',sport,requested:{homeTeam,awayTeam,commenceTime:b.commenceTime||b.eventTime||null},market}); }
 catch(e){return res.status(e.status===429?429:502).json({ok:false,error:'Market lookup failed.',detail:e.message});}
};
