'use strict';
const crypto=require('crypto');
const {query,getUser,createSession,endSession,passwordHash,verifyPassword}=require('../lib/auth');
function email(v){return String(v||'').trim().toLowerCase();}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST'&&req.method!=='GET') return res.status(405).json({ok:false,error:'Method not allowed'});
 try {
  if(req.method==='GET'){const u=await getUser(req);return res.status(200).json({ok:true,user:u?{id:u.id,email:u.email,role:u.role}:null});}
  const b=req.body||{}; const action=String(b.action||'').toLowerCase();
  if(action==='admin-login'){
   const supplied=String(b.adminKey||'');
   const configured=String(process.env.ELITEODDS_ADMIN_KEY||'');
   if(!configured||Buffer.byteLength(supplied)!==Buffer.byteLength(configured)||!crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(configured)))
    return res.status(401).json({ok:false,error:'Admin key is incorrect.'});
   // A reserved administrator identity is bootstrapped only after server-side key verification.
   const email='admin@eliteodds.local';
   const temporaryHash=passwordHash(crypto.randomBytes(48).toString('hex'));
   const result=await query(`INSERT INTO eo_users(email,password_hash,role) VALUES($1,$2,'admin')
    ON CONFLICT(email) DO UPDATE SET role='admin',disabled_at=NULL RETURNING id,email,role`,[email,temporaryHash]);
   await createSession(result.rows[0].id,res);
   return res.status(200).json({ok:true,user:result.rows[0],authMethod:'admin-key'});
  }
  if(action==='logout'){await endSession(req,res);return res.status(200).json({ok:true});}
  if(action==='register'){
   const e=email(b.email),p=String(b.password||'');
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)||p.length<12||p.length>200) return res.status(400).json({ok:false,error:'Use a valid email and a password of at least 12 characters.'});
   const result=await query('INSERT INTO eo_users(email,password_hash) VALUES($1,$2) ON CONFLICT(email) DO NOTHING RETURNING id,email,role',[e,passwordHash(p)]);
   if(!result.rows[0]) return res.status(409).json({ok:false,error:'An account with that email already exists.'});
   await createSession(result.rows[0].id,res);
   return res.status(201).json({ok:true,user:result.rows[0],notice:'Account created. Email verification and abuse protection must be configured before public launch.'});
  }
  if(action==='login'){
   const e=email(b.email),p=String(b.password||'');
   const r=await query('SELECT id,email,role,password_hash FROM eo_users WHERE email=$1 AND disabled_at IS NULL',[e]);
   if(!r.rows[0]||!verifyPassword(p,r.rows[0].password_hash)) return res.status(401).json({ok:false,error:'Email or password is incorrect.'});
   await createSession(r.rows[0].id,res);
   return res.status(200).json({ok:true,user:{id:r.rows[0].id,email:r.rows[0].email,role:r.rows[0].role}});
  }
  return res.status(400).json({ok:false,error:'Use register, login, or logout.'});
 }catch(e){return res.status(503).json({ok:false,error:'Authentication service unavailable. Check database migration and configuration.'});}
};
