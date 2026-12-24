'use strict';
const crypto = require('crypto');
const { query } = require('./db');

const COOKIE = 'eo_session';
const SESSION_DAYS = 7;
function cookieOptions() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
function parseCookies(header='') {
  return Object.fromEntries(String(header).split(';').map(x=>x.trim()).filter(Boolean).map(x=>{
    const i=x.indexOf('='); return [x.slice(0,i), decodeURIComponent(x.slice(i+1))];
  }));
}
function setSessionCookie(res, token, maxAge) {
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);
}
function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
async function createSession(userId, res) {
  const token=crypto.randomBytes(32).toString('base64url');
  const expires=new Date(Date.now()+SESSION_DAYS*86400000);
  await query('INSERT INTO user_sessions(user_id,token_hash,expires_at) VALUES($1,$2,$3)',[userId,hashToken(token),expires]);
  setSessionCookie(res,token,SESSION_DAYS*86400);
}
async function getUser(req) {
  const token=parseCookies(req.headers.cookie||'')[COOKIE];
  if(!token) return null;
  const r=await query(`SELECT u.id,u.email,u.role FROM user_sessions s JOIN eo_users u ON u.id=s.user_id
    WHERE s.token_hash=$1 AND s.expires_at>NOW() AND u.disabled_at IS NULL LIMIT 1`,[hashToken(token)]);
  return r.rows[0]||null;
}
async function endSession(req,res) {
  const token=parseCookies(req.headers.cookie||'')[COOKIE];
  if(token) await query('DELETE FROM user_sessions WHERE token_hash=$1',[hashToken(token)]);
  res.setHeader('Set-Cookie',cookieOptions());
}
function passwordHash(password) {
  const salt=crypto.randomBytes(16);
  const derived=crypto.scryptSync(password,salt,64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}
function verifyPassword(password,stored) {
  const [kind,saltHex,hashHex]=String(stored||'').split('$');
  if(kind!=='scrypt'||!saltHex||!hashHex) return false;
  const actual=crypto.scryptSync(password,Buffer.from(saltHex,'hex'),64);
  const expected=Buffer.from(hashHex,'hex');
  return actual.length===expected.length&&crypto.timingSafeEqual(actual,expected);
}
module.exports={query,getUser,createSession,endSession,passwordHash,verifyPassword};
