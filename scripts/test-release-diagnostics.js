'use strict';
const fs=require('fs');
const scan=fs.readFileSync(require('path').join(__dirname,'../api-handlers/opportunity-scan.js'),'utf8');
const ui=fs.readFileSync(require('path').join(__dirname,'../public/v5.html'),'utf8');
const pkg=require('../package.json');
function ok(v,m){if(!v)throw new Error(m);}
ok(pkg.version==='5.14.0','package version must be 5.14.0');
ok(scan.includes('modelDiagnosticDetails'),'scan must retain structured model diagnostics');
for(const field of ['oddsHome','oddsAway','espnHomeId','espnAwayId','venueVerified','venueSource','formQuality','homeSample','awaySample','fetchedAt']){
  ok(scan.includes(field),`missing structured diagnostic field: ${field}`);
}
ok(scan.includes('modelDiagnostics'),'diagnostics must be persisted with opportunity explanation');
ok(ui.includes('BUILD V5.14.0')&&ui.includes('RUNNING BUILD · V5.14.0'),'visible build markers missing');
ok(ui.includes('ex.modelDiagnostics'),'opportunity details must render structured diagnostics');
ok(ui.includes('d.modelDiagnostics'),'scan completion must surface scan diagnostics');
console.log('release diagnostics tests passed: version marker, structured matchup diagnostics, opportunity detail rendering and scan summary');
