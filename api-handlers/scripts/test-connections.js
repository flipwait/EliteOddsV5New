'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const authPath=require.resolve('../lib/auth');
const calls=[];
let storedCiphertext=null;
const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
const seed=privateKey.export({format:'der',type:'pkcs8'}).subarray(-32);
const secret=seed.toString('base64');
const apiKey='test-polymarket-key-id';
require.cache[authPath]={id:authPath,filename:authPath,loaded:true,exports:{
 getUser:async()=>({id:'00000000-0000-0000-0000-000000000001'}),
 query:async(sql,params)=>{
  calls.push({sql,params});
  if(/SELECT credential_ciphertext/.test(sql)) return {rows:storedCiphertext?[{credential_ciphertext:storedCiphertext}]:[]};
  if(/INSERT INTO exchange_connections/.test(sql)){storedCiphertext=params[2];return{rows:[],rowCount:1};}
  if(/UPDATE exchange_connections/.test(sql)){storedCiphertext=params[2];return{rows:[],rowCount:1};}
  if(/^\s*SELECT/i.test(sql))return{rows:[{venue:'kalshi',credential_ciphertext:storedCiphertext}]};
  if(/DELETE FROM exchange_connections/.test(sql)){storedCiphertext=null;return{rows:[],rowCount:1};}
  return{rows:[],rowCount:1};
 }
}};
process.env.ELITEODDS_CREDENTIALS_KEY=crypto.randomBytes(32).toString('hex');
const originalFetch=global.fetch;
global.fetch=async(url,opts)=>{
 assert.equal(url,'https://api.polymarket.us/v1/portfolio/positions');
 assert.equal(opts.method,'GET');
 const ts=opts.headers['X-PM-Timestamp'];
 const sig=Buffer.from(opts.headers['X-PM-Signature'],'base64');
 assert.equal(opts.headers['X-PM-Access-Key'],apiKey);
 assert.equal(crypto.verify(null,Buffer.from(ts+'GET/v1/portfolio/positions'),publicKey,sig),true,'Ed25519 request signature verifies');
 return {ok:true,status:200,json:async()=>({positions:[]})};
};
const handler=require('../api-handlers/connections');
function res(){return{statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(b){this.body=b;return this}}}
(async()=>{
 let r=res();
 await handler({method:'POST',body:{venue:'polymarket_us',apiKey,apiSecret:secret}},r);
 assert.equal(r.statusCode,200);assert.equal(r.body.saved,true);
 const ciphertext=storedCiphertext;assert.ok(ciphertext);assert.ok(!ciphertext.includes(secret));assert.equal(ciphertext.split(':').length,3);
 r=res();await handler({method:'POST',body:{venue:'polymarket_us',action:'test'}},r);
 assert.equal(r.statusCode,200);assert.equal(r.body.connected,true);
 assert.ok(storedCiphertext!==ciphertext,'verification metadata is re-encrypted at rest');
 r=res();await handler({method:'GET'},r);
 assert.equal(r.body.connections[0].saved,true);assert.equal(r.body.connections[0].connected,true);
 assert.equal(JSON.stringify(r.body).includes(secret),false,'secret never returned');
 r=res();await handler({method:'DELETE',body:{venue:'polymarket_us'}},r);
 assert.equal(r.body.disconnected,true);
 global.fetch=originalFetch;
 console.log('connection tests passed: encrypted save, Ed25519 signature, authenticated read-only Polymarket verification, safe status, disconnect');
})().catch(e=>{global.fetch=originalFetch;console.error(e);process.exit(1)});
