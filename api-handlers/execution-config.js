'use strict';
const {query}=require('../lib/db');
const {getUser}=require('../lib/auth');
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','POST'].includes(req.method))return res.status(405).json({ok:false,error:'GET or POST only.'});
 try{
  const user=await getUser(req);if(!user)return res.status(401).json({ok:false,error:'Sign in required.'});
  if(req.method==='GET'){
   const r=await query('SELECT mode,auto_enabled,kill_switch,max_order_usd,max_daily_usd,max_open_positions,min_edge_pp,allowed_grades,updated_at FROM user_execution_settings WHERE user_id=$1',[user.id]);
   const x=r.rows[0]||{};
   const c=await query('SELECT venue,created_at FROM exchange_connections WHERE user_id=$1 ORDER BY venue',[user.id]);
   return res.status(200).json({ok:true,settings:{mode:x.mode||'paper',autoEnabled:false,killSwitch:true,maxOrderUsd:Number(x.max_order_usd||10),dailyLimitUsd:Number(x.max_daily_usd||25),maxOpenPositions:Number(x.max_open_positions||2),minEdgePp:Number(x.min_edge_pp||2),allowedGrades:x.allowed_grades||['A / ELITE'],updatedAt:x.updated_at||null},connections:c.rows.map(v=>({venue:v.venue,connected:true})),liveExecutionAvailable:false,platformLock:true});
  }
  const b=req.body||{};
  if(b.autoEnabled===true||b.liveEnabled===true||String(b.mode||'').toLowerCase()==='live')return res.status(423).json({ok:false,error:'Platform safety lock: live and automatic execution cannot be enabled in this release.'});
  const maxOrder=Number(b.maxOrderUsd??10),daily=Number(b.dailyLimitUsd??25),open=Number(b.maxOpenPositions??2),edge=Number(b.minEdgePp??2);
  if(!Number.isFinite(maxOrder)||maxOrder<1||maxOrder>500||!Number.isFinite(daily)||daily<maxOrder||daily>5000||!Number.isInteger(open)||open<1||open>20||!Number.isFinite(edge)||edge<0||edge>30)return res.status(400).json({ok:false,error:'Risk limits out of range. Order $1–$500, daily cap at least order and <=$5,000, open positions 1–20, edge 0–30pp.'});
  await query(`INSERT INTO user_execution_settings(user_id,mode,auto_enabled,kill_switch,max_order_usd,max_daily_usd,max_open_positions,min_edge_pp,allowed_grades)
   VALUES($1,'paper',false,true,$2,$3,$4,$5,ARRAY['A / ELITE']) ON CONFLICT(user_id) DO UPDATE SET mode='paper',auto_enabled=false,kill_switch=true,max_order_usd=EXCLUDED.max_order_usd,max_daily_usd=EXCLUDED.max_daily_usd,max_open_positions=EXCLUDED.max_open_positions,min_edge_pp=EXCLUDED.min_edge_pp,allowed_grades=ARRAY['A / ELITE'],updated_at=NOW()`,[user.id,maxOrder,daily,open,edge]);
  return res.status(200).json({ok:true,saved:true,liveExecutionAvailable:false,platformLock:true,message:'Paper-mode risk settings saved. Automatic and live execution remain locked.'});
 }catch(e){return res.status(503).json({ok:false,error:'Execution settings require migrations 004–006 and a working database.'});}
};
