'use strict';
const fs=require('fs');
const scan=fs.readFileSync(require('path').join(__dirname,'../api-handlers/opportunity-scan.js'),'utf8');
const ui=fs.readFileSync(require('path').join(__dirname,'../public/v5.html'),'utf8');
const pkg=require('../package.json');
function ok(v,m){if(!v)throw new Error(m);}
ok(pkg.version==='5.19.0','package version must be 5.19.0');
ok(scan.includes('modelDiagnosticDetails'),'scan must retain structured model diagnostics');
for(const field of ['oddsHome','oddsAway','espnHomeId','espnAwayId','venueVerified','venueSource','formQuality','homeSample','awaySample','fetchedAt']){
  ok(scan.includes(field),`missing structured diagnostic field: ${field}`);
}
ok(scan.includes('modelDiagnostics'),'diagnostics must be persisted with opportunity explanation');
ok(ui.includes('BUILD V5.19.0'),'visible build marker missing');
ok(ui.includes('<title>EliteOdds V5.19.0'),'browser title has stale build label');
ok(ui.includes('predictions recorded;') && ui.includes('odds snapshots saved · Build V5.19.0.'),'scan completion must report saved predictions and odds snapshots');
ok(ui.includes("explanation['Running build']='V5.19.0'"),'opportunity details have stale build label');
ok(ui.includes('ex.modelDiagnostics'),'opportunity details must render structured diagnostics');
ok(ui.includes('d.modelDiagnostics'),'scan completion must surface scan diagnostics');
const validation=fs.readFileSync(require('path').join(__dirname,'../api-handlers/validation-report.js'),'utf8');
const api=fs.readFileSync(require('path').join(__dirname,'../api/index.js'),'utf8');
ok(api.includes("'validation-report': require('../api-handlers/validation-report')"),'validation report route missing');
ok(validation.includes('MIN_VALIDATION_SAMPLE = 100'),'independent review sample floor missing');
ok(validation.includes('walk-forward backtest'),'must disclose historical replay limitation');
ok(validation.includes('gradesUnlocked: false'),'validation report must not unlock grades');
console.log('release diagnostics tests passed: version marker, structured matchup diagnostics, opportunity detail rendering and scan summary');
