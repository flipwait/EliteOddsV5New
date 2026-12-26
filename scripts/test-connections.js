'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const authPath=require.resolve('../lib/auth');
const calls=[];
require.cache[authPath]={id:authPath,filename:authPath,loaded:true,exports:{
 getUser:async()=>({id:'00000000-0000-0000-0000-000000000001'}),
 query:async(sql,params)=>{calls.push({sql,params});if(/^\s*SELECT/i.test(sql))return{rows:[{venue:'kalshi'}]};return{rows:[],rowCount:1};}
}};
process.env.ELITEODDS_CREDENTIALS_KEY=crypto.randomBytes(32).toString('hex');
const handler=require('../api-handlers/connections');
function res(){return{statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(b){this.body=b;return this}}}
(async()=>{
 const secret='do-not-store-plaintext';let r=res();
 await handler({method:'POST',body:{venue:'kalshi',apiKey:'test-id',apiSecret:secret}},r);
 assert.equal(r.statusCode,200);assert.equal(r.body.saved,true);
 const saved=calls.find(x=>/INSERT INTO exchange_connections/.test(x.sql));assert.ok(saved);
 const ciphertext=saved.params[2];assert.ok(!ciphertext.includes(secret));assert.equal(ciphertext.split(':').length,3);
 r=res();await handler({method:'GET'},r);assert.equal(r.body.connections[0].saved,true);assert.equal(r.body.connections[0].credential_ciphertext,undefined);
 r=res();await handler({method:'DELETE',body:{venue:'kalshi'}},r);assert.equal(r.body.disconnected,true);
 console.log('connection tests passed: authenticated route, encrypted persistence, no secret readback, disconnect');
})().catch(e=>{console.error(e);process.exit(1)});
