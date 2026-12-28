'use strict';
const assert=require('assert');
const engine=require('../api-handlers/engine');
const models=require('../lib/sportModels');
const cases=[
 ['nba',models.predictNbaGame({homeRating:1600,awayRating:1550})],
 ['nfl',models.predictNflGame({homeRating:1600,awayRating:1550})],
 ['nhl',models.predictNhlGame({homeRating:1600,awayRating:1550})],
 ['cbb',models.predictCbbGame({homeRating:1600,awayRating:1550})],
 ['cfb',models.predictCfbGame({homeRating:1600,awayRating:1550})]
];
for(const [sport,p] of cases){assert.strictEqual(p.available,true,sport+' baseline available');assert.ok(p.homeWinProbability>0.5,sport+' home probability');assert.ok(p.awayWinProbability>0&&p.awayWinProbability<0.5,sport+' away probability');assert.strictEqual(engine.deriveModelProbability(p,'home'),p.homeWinProbability);assert.strictEqual(engine.deriveModelProbability(p,'away'),p.awayWinProbability);}
const p=models.predictNbaGame({homeRating:1600,awayRating:1550});
const derived=engine.deriveModelProbability(p,'home');
const grade=engine.evaluate({modelProbability:derived,marketProbability:0.5,dataQuality:'unverified',sampleSize:0,modelValidated:true},{available:true});
assert.strictEqual(grade.grade,'REVIEW','baseline must not be promoted to A/B by caller flags');
const noBet=engine.evaluate({modelProbability:0.45,marketProbability:0.5},{available:true});
assert.strictEqual(noBet.grade,'NO BET');
assert.strictEqual(engine.deriveModelProbability({available:true,overProbability:0.6,underProbability:0.4},'under'),0.4);
async function integration(){
 let payload=null,statusCode=200;
 const res={setHeader(){return this;},status(n){statusCode=n;return this;},json(x){payload=x;return x;}};
 await engine({method:'POST',body:{type:'nba-game',sport:'nba',homeTeam:'Boston Celtics',awayTeam:'New York Knicks',homeRating:1600,awayRating:1550,marketProbability:0.50,selection:'home',save:false,dataQuality:'unverified'},headers:{}},res);
 assert.strictEqual(statusCode,200);
 assert.strictEqual(payload.ok,true);
 assert.strictEqual(payload.evaluation.modelProbability,payload.prediction.homeWinProbability,'grade must use model-derived probability');
 assert.strictEqual(payload.evaluation.grade,'REVIEW','unvalidated NBA baseline must remain review');
 assert.ok(payload.generatedAt&&payload.audit&&payload.audit.inputs.homeRating===1600);
}
integration().then(()=>console.log('five-sport model, API integration and evidence-gated grading tests passed')).catch(e=>{console.error(e);process.exitCode=1;});
