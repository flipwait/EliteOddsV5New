'use strict';
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const api=fs.readFileSync(path.join(root,'api/index.js'),'utf8');
const ui=fs.readFileSync(path.join(root,'public/v5.html'),'utf8');
const endpoint=fs.readFileSync(path.join(root,'api-handlers/system-check.js'),'utf8');
const pkg=require('../package.json');
function ok(x,m){if(!x)throw Error(m);}
ok(pkg.version==='5.19.0','package version');
ok(api.includes("'system-check': require('../api-handlers/system-check')"),'system-check route registration');
ok(ui.includes('BUILD V5.19.0'),'visible version marker');
ok(endpoint.includes("const VERSION = '5.19.0'"),'system check API version must match release');
ok(ui.includes('id="systemCheckStatus"')&&ui.includes('RUN DIAGNOSTICS'),'system diagnostics must live in Opportunity Center');
ok(!ui.includes('id="page-system"'),'standalone system page should be removed');
ok(ui.includes("eoJson('/api/system-check')"),'UI invokes health endpoint');
for(const s of ['predictNbaGame','predictNflGame','predictNhlGame','predictCbbGame','predictCfbGame','validProbabilityPair','NOT_TESTED','THE_ODDS_API_KEY'])ok(endpoint.includes(s),'missing health test component '+s);
ok(!endpoint.includes('apiSecret')&&!endpoint.includes('credential_ciphertext'),'must not expose credentials');
console.log('system-check release tests passed');
