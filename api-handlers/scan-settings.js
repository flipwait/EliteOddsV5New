'use strict';
const { query } = require('../lib/db');
const { getUser } = require('../lib/auth');
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!['GET','POST'].includes(req.method))return res.status(405).json({ok:false,error:'GET or POST only.'});
 try{const user=await getUser(req);if(!user)return res.status(401).json({ok:false,error:'Sign in required.'});
  if(req.method==='GET'){
   const r=await query('SELECT mode,interval_minutes AS "intervalMinutes",enabled,updated_at AS "updatedAt" FROM eo_scan_preferences WHERE user_id=$1',[user.id]);
   return res.status(200).json({ok:true,settings:r.rows[0]||{mode:'manual',intervalMinutes:30,enabled:false},schedulerReady:false,note:'Manual scanning is available. Scheduled and 24/7 background execution require a configured server-side scheduler; saving a preference does not start background jobs.'});
  }
  const b=req.body||{},mode=String(b.mode||'manual'),interval=Number(b.intervalMinutes||30),enabled=Boolean(b.enabled);
  if(!['manual','scheduled','continuous'].includes(mode)||![15,30,60].includes(interval))return res.status(400).json({ok:false,error:'Invalid scan mode or interval.'});
  const active=mode==='manual'?false:enabled;
  const r=await query(`INSERT INTO eo_scan_preferences(user_id,mode,interval_minutes,enabled) VALUES($1,$2,$3,$4)
   ON CONFLICT(user_id) DO UPDATE SET mode=EXCLUDED.mode,interval_minutes=EXCLUDED.interval_minutes,enabled=EXCLUDED.enabled,updated_at=NOW()
   RETURNING mode,interval_minutes AS "intervalMinutes",enabled,updated_at AS "updatedAt"`,[user.id,mode,interval,active]);
  return res.status(200).json({ok:true,settings:r.rows[0],schedulerReady:false,note:mode==='manual'?'Manual scan mode saved.':'Preference saved but background scheduler is not configured; no automatic scans will run yet.'});
 }catch(e){return res.status(503).json({ok:false,error:'Scan preferences require migration 008 and Neon.'});}
};
