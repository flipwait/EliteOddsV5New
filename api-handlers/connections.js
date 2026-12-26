'use strict';
const crypto=require('crypto');
const {query,getUser}=require('../lib/auth');
function key(){const raw=process.env.ELITEODDS_CREDENTIALS_KEY||'';if(!/^[0-9a-fA-F]{64}$/.test(raw))throw new Error('ELITEODDS_CREDENTIALS_KEY must be 32-byte hex');return Buffer.from(raw,'hex');}
function parseBody(req){let b=req.body;if(typeof b==='string'){try{b=JSON.parse(b)}catch(_){b={}}}if(Buffer.isBuffer(b)){try{b=JSON.parse(b.toString('utf8'))}catch(_){b={}}}if(!b||typeof b!=='object'||Array.isArray(b))return {};for(const k of ['body','data','payload']){let v=b[k];if(typeof v==='string'){try{v=JSON.parse(v)}catch(_){v=null}}if(v&&typeof v==='object'&&!Array.isArray(v)&&v.venue)return v;}return b;}
function encrypt(value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);const data=Buffer.concat([c.update(String(value),'utf8'),c.final()]);return [iv.toString('hex'),c.getAuthTag().toString('hex'),data.toString('hex')].join(':');}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'&&req.method!=='POST'&&req.method!=='DELETE')return res.status(405).json({ok:false,error:'Method not allowed'});
 try{
  const user=await getUser(req);if(!user)return res.status(401).json({ok:false,error:'Sign in required.'});
  if(req.method==='GET'){
   const r=await query('SELECT venue,created_at AS "connectedAt",updated_at AS "updatedAt" FROM exchange_connections WHERE user_id=$1',[user.id]);
   return res.status(200).json({ok:true,connections:r.rows.map(x=>({...x,saved:true}))});
  }
  const b=parseBody(req);
  const venue=String(b.venue||'').toLowerCase();
  if(!['polymarket_us','kalshi'].includes(venue))return res.status(400).json({ok:false,error:'Venue must be polymarket_us or kalshi.'});
  if(req.method==='DELETE'){await query('DELETE FROM exchange_connections WHERE user_id=$1 AND venue=$2',[user.id,venue]);return res.status(200).json({ok:true,disconnected:true});}
  const apiKey=String(b.apiKey||'').trim(),secret=String(b.apiSecret||'').trim();
  if(!apiKey||!secret||apiKey.length>4096||secret.length>12000)return res.status(400).json({ok:false,error:'API key and secret are required.'});
  const cipher=encrypt(JSON.stringify({apiKey,apiSecret:secret}));
  await query(`INSERT INTO exchange_connections(user_id,venue,credential_ciphertext)
    VALUES($1,$2,$3) ON CONFLICT(user_id,venue) DO UPDATE SET credential_ciphertext=EXCLUDED.credential_ciphertext,updated_at=NOW()`,[user.id,venue,cipher]);
  return res.status(200).json({ok:true,saved:true,venue,message:'Credentials encrypted server-side. Live execution remains disabled.'});
 }catch(e){return res.status(503).json({ok:false,error:e.message.includes('ELITEODDS_CREDENTIALS_KEY')?e.message:'Could not save exchange connection. Check database and encryption configuration.'});}
};
