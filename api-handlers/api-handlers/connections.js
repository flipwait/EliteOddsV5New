'use strict';
const crypto=require('crypto');
const {query,getUser}=require('../lib/auth');

function key(){
 const raw=process.env.ELITEODDS_CREDENTIALS_KEY||'';
 if(!/^[0-9a-fA-F]{64}$/.test(raw)) throw new Error('ELITEODDS_CREDENTIALS_KEY must be 32-byte hex');
 return Buffer.from(raw,'hex');
}
function parseBody(req){
 let b=req.body;
 if(typeof b==='string'){try{b=JSON.parse(b)}catch(_){b={}}}
 if(Buffer.isBuffer(b)){try{b=JSON.parse(b.toString('utf8'))}catch(_){b={}}}
 if(!b||typeof b!=='object'||Array.isArray(b)) return {};
 for(const k of ['body','data','payload']){
  let v=b[k]; if(typeof v==='string'){try{v=JSON.parse(v)}catch(_){v=null}}
  if(v&&typeof v==='object'&&!Array.isArray(v)&&v.venue) return v;
 }
 return b;
}
function encrypt(value){
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);
 const data=Buffer.concat([c.update(String(value),'utf8'),c.final()]);
 return [iv.toString('hex'),c.getAuthTag().toString('hex'),data.toString('hex')].join(':');
}
function decrypt(value){
 const [ivHex,tagHex,dataHex]=String(value||'').split(':');
 if(!ivHex||!tagHex||!dataHex) throw new Error('Stored credentials could not be decrypted.');
 const d=crypto.createDecipheriv('aes-256-gcm',key(),Buffer.from(ivHex,'hex'));
 d.setAuthTag(Buffer.from(tagHex,'hex'));
 return Buffer.concat([d.update(Buffer.from(dataHex,'hex')),d.final()]).toString('utf8');
}
function polymarketHeaders(keyId,secretKey,method,path){
 const raw=Buffer.from(String(secretKey||''),'base64');
 if(raw.length<32) throw new Error('Polymarket Secret Key is not a valid base64 Ed25519 private key.');
 // Polymarket US documents the first 32 decoded bytes as the Ed25519 seed.
 const der=Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),raw.subarray(0,32)]);
 const privateKey=crypto.createPrivateKey({key:der,format:'der',type:'pkcs8'});
 const timestamp=String(Date.now());
 const signature=crypto.sign(null,Buffer.from(timestamp+method+path),privateKey).toString('base64');
 return {'X-PM-Access-Key':keyId,'X-PM-Timestamp':timestamp,'X-PM-Signature':signature,'Accept':'application/json'};
}
async function testPolymarket(userId){
 const r=await query('SELECT credential_ciphertext FROM exchange_connections WHERE user_id=$1 AND venue=$2',[userId,'polymarket_us']);
 if(!r.rows[0]) return {status:404,body:{ok:false,error:'Save Polymarket credentials before testing.'}};
 let creds;
 try{creds=JSON.parse(decrypt(r.rows[0].credential_ciphertext));}
 catch(_){return {status:500,body:{ok:false,error:'Could not decrypt saved credentials. Check encryption key consistency.'}};}
 let verification;
 try{
  const path='/v1/portfolio/positions';
  const headers=polymarketHeaders(creds.apiKey,creds.apiSecret,'GET',path);
  const response=await fetch('https://api.polymarket.us'+path,{method:'GET',headers,signal:AbortSignal.timeout(10000)});
  if(response.status===401||response.status===403){
   verification={status:'rejected',checkedAt:new Date().toISOString()};
   await query('UPDATE exchange_connections SET credential_ciphertext=$3,updated_at=NOW() WHERE user_id=$1 AND venue=$2',[userId,'polymarket_us',encrypt(JSON.stringify({...creds,verification}))]);
   return {status:401,body:{ok:false,connected:false,error:'Polymarket rejected the credentials or signature. Check the Key ID and Secret Key.'}};
  }
  if(response.status===429) return {status:429,body:{ok:false,connected:false,error:'Polymarket rate limit reached. Wait briefly and try again.'}};
  if(!response.ok) return {status:502,body:{ok:false,connected:false,error:'Polymarket returned HTTP '+response.status+'. Credentials were not confirmed.'}};
  verification={status:'connected',checkedAt:new Date().toISOString()};
  await query('UPDATE exchange_connections SET credential_ciphertext=$3,updated_at=NOW() WHERE user_id=$1 AND venue=$2',[userId,'polymarket_us',encrypt(JSON.stringify({...creds,verification}))]);
  return {status:200,body:{ok:true,connected:true,venue:'polymarket_us',verifiedAt:verification.checkedAt,message:'Polymarket authenticated successfully. Live trading remains disabled.'}};
 }catch(e){
  const message=e&&e.name==='TimeoutError'?'Polymarket authentication request timed out. Try again.':'Could not complete Polymarket authentication. Check network access and saved credentials.';
  return {status:502,body:{ok:false,connected:false,error:message}};
 }
}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'&&req.method!=='POST'&&req.method!=='DELETE') return res.status(405).json({ok:false,error:'Method not allowed'});
 try{
  const user=await getUser(req); if(!user) return res.status(401).json({ok:false,error:'Sign in required.'});
  if(req.method==='GET'){
   const r=await query('SELECT venue,credential_ciphertext,created_at AS "connectedAt",updated_at AS "updatedAt" FROM exchange_connections WHERE user_id=$1',[user.id]);
   return res.status(200).json({ok:true,connections:r.rows.map(x=>{
    let verification=null;try{verification=JSON.parse(decrypt(x.credential_ciphertext)).verification||null;}catch(_){}
    return {venue:x.venue,connectedAt:x.connectedAt,updatedAt:x.updatedAt,saved:true,connected:!!(verification&&verification.status==='connected'),verifiedAt:verification&&verification.status==='connected'?verification.checkedAt:null};
   })});
  }
  const b=parseBody(req);
  const venue=String(b.venue||'').toLowerCase();
  if(!['polymarket_us','kalshi'].includes(venue)) return res.status(400).json({ok:false,error:'Venue must be polymarket_us or kalshi.'});
  if(req.method==='DELETE'){
   await query('DELETE FROM exchange_connections WHERE user_id=$1 AND venue=$2',[user.id,venue]);
   return res.status(200).json({ok:true,disconnected:true});
  }
  if(String(b.action||'').toLowerCase()==='test'){
   if(venue!=='polymarket_us') return res.status(501).json({ok:false,error:'Kalshi verification will be added in the next exchange-auth update.'});
   const result=await testPolymarket(user.id);
   return res.status(result.status).json(result.body);
  }
  const apiKey=String(b.apiKey||'').trim(),secret=String(b.apiSecret||'').trim();
  if(!apiKey||!secret||apiKey.length>4096||secret.length>12000) return res.status(400).json({ok:false,error:'API key and secret are required.'});
  const cipher=encrypt(JSON.stringify({apiKey,apiSecret:secret,verification:{status:'saved',checkedAt:null}}));
  await query(`INSERT INTO exchange_connections(user_id,venue,credential_ciphertext)
    VALUES($1,$2,$3) ON CONFLICT(user_id,venue) DO UPDATE SET credential_ciphertext=EXCLUDED.credential_ciphertext,updated_at=NOW()`,[user.id,venue,cipher]);
  return res.status(200).json({ok:true,saved:true,venue,message:'Credentials encrypted server-side. Exchange authentication has not yet been tested; live execution remains disabled.'});
 }catch(e){
  return res.status(503).json({ok:false,error:e.message.includes('ELITEODDS_CREDENTIALS_KEY')?e.message:'Could not manage exchange connection. Check database and encryption configuration.'});
 }
};
