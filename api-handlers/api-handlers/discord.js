'use strict';
const crypto=require('crypto');
const {query,getUser}=require('../lib/auth');
function key(){const raw=process.env.ELITEODDS_CREDENTIALS_KEY||'';if(!/^[0-9a-fA-F]{64}$/.test(raw))throw new Error('ELITEODDS_CREDENTIALS_KEY must be 32-byte hex');return Buffer.from(raw,'hex');}
function encrypt(value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);const data=Buffer.concat([c.update(String(value),'utf8'),c.final()]);return [iv.toString('hex'),c.getAuthTag().toString('hex'),data.toString('hex')].join(':');}
function decrypt(value){const [iv,tag,data]=String(value).split(':');const d=crypto.createDecipheriv('aes-256-gcm',key(),Buffer.from(iv,'hex'));d.setAuthTag(Buffer.from(tag,'hex'));return Buffer.concat([d.update(Buffer.from(data,'hex')),d.final()]).toString('utf8');}
function validWebhook(value){try{const u=new URL(value);return u.protocol==='https:'&&['discord.com','discordapp.com'].includes(u.hostname)&&/^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+$/.test(u.pathname);}catch{return false;}}
async function postWebhook(url,payload){const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw new Error('Discord returned HTTP '+r.status);}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','POST','DELETE'].includes(req.method))return res.status(405).json({ok:false,error:'Method not allowed'});
 try{
  const user=await getUser(req);if(!user)return res.status(401).json({ok:false,error:'Sign in required.'});
  if(req.method==='GET'){const r=await query('SELECT created_at FROM discord_connections WHERE user_id=$1',[user.id]);return res.status(200).json({ok:true,connected:!!r.rowCount,connectedAt:r.rows[0]?.created_at||null});}
  if(req.method==='DELETE'){await query('DELETE FROM discord_connections WHERE user_id=$1',[user.id]);return res.status(200).json({ok:true,disconnected:true});}
  const body=req.body||{},action=String(body.action||'save');
  const row=await query('SELECT webhook_ciphertext FROM discord_connections WHERE user_id=$1',[user.id]);
  if(action==='save'){
   const url=String(body.webhookUrl||'').trim();if(!validWebhook(url))return res.status(400).json({ok:false,error:'Enter a valid Discord channel webhook URL.'});
   const cipher=encrypt(url);await query(`INSERT INTO discord_connections(user_id,webhook_ciphertext) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET webhook_ciphertext=EXCLUDED.webhook_ciphertext,updated_at=NOW()`,[user.id,cipher]);
   return res.status(200).json({ok:true,saved:true});
  }
  if(!row.rowCount)return res.status(400).json({ok:false,error:'Connect a Discord webhook first.'});
  const url=decrypt(row.rows[0].webhook_ciphertext);
  if(action==='test'){await postWebhook(url,{embeds:[{title:'EliteOdds V5 · Discord connected',description:'Your private channel is connected. This is a test message, not a betting pick.',color:2015199,footer:{text:'EliteOdds · Test notification'}}]});return res.status(200).json({ok:true,sent:true});}
  if(action==='publish'){
   const p=body.pick||{};const grade=String(p.grade||'');if(!['A / ELITE','B / GOOD'].includes(grade))return res.status(400).json({ok:false,error:'Only A / ELITE or B / GOOD opportunities can be published.'});
   const fields=[['Sport',p.sport],['Matchup',p.matchup],['Market',p.market],['Price',p.price],['Model probability',p.modelProbability],['Edge',p.edge],['Smart Money',p.smartMoney]];
   const embed={title:`${grade} · ${String(p.sport||'Sports').slice(0,30)} opportunity`,description:String(p.summary||'EliteOdds opportunity update').slice(0,900),color:grade==='A / ELITE'?2015199:15844367,fields:fields.filter(x=>x[1]!=null&&String(x[1]).length).map(([name,value])=>({name,value:String(value).slice(0,200),inline:true})),footer:{text:'EliteOdds · Verify current market price before acting'}};
   await postWebhook(url,{embeds:[embed]});return res.status(200).json({ok:true,sent:true});
  }
  return res.status(400).json({ok:false,error:'Unknown action.'});
 }catch(e){return res.status(503).json({ok:false,error:e.message.includes('ELITEODDS_CREDENTIALS_KEY')?e.message:'Discord request failed. Check your connection and server configuration.'});}
};
