'use strict';
const assert=require('assert');
const path=require('path');
const espnPath=require.resolve('../lib/espn');
const espn=require('../lib/espn');
const fixture={
 homeName:'Boston Celtics',awayName:'New York Knicks',venueVerified:true,venueSource:'espn-schedule',
 formQuality:'strong',formNote:'Current form (L10 splits)',formPriorSeason:false,
 homeL10:{w:7,l:3,n:10,wr:.7,rf:116.2,ra:108.1},awayL10:{w:5,l:5,n:10,wr:.5,rf:109.2,ra:108.8},
 homeL5:{w:4,l:1,n:5,wr:.8,rf:119,ra:107},awayL5:{w:3,l:2,n:5,wr:.6,rf:110,ra:109},
 homeRestDays:2,awayRestDays:1,h2h:{n:3,homeWins:2,awayWins:1,homeWr:.667},
 winProb:{homeWinProb:.61,awayWinProb:.39,logit:.45,parts:[{k:'homeL10',n:10}]}
};
// Stub the network-backed ESPN matchup call before loading the handler.
require.cache[espnPath].exports.matchupForEvent=async()=>fixture;
const engine=require('../api-handlers/engine');
for(const sport of ['nba','nfl','nhl']){
 const built=engine.mapEspnMatchupToPrediction(sport,fixture);
 assert.ok(built.prediction.available,sport+' prediction available');
 assert.strictEqual(built.prediction.homeWinProbability,.61);
 assert.strictEqual(built.prediction.awayWinProbability,.39);
 assert.strictEqual(built.dataQuality,'partial','unofficial ESPN source must remain partial');
 assert.strictEqual(built.sampleSize,10);
 assert.ok(built.dataContext.venueVerified);
}
assert.ok(engine.mapEspnMatchupToPrediction('nba',{...fixture,venueVerified:false}).error,'unverified venue rejected');
assert.ok(engine.mapEspnMatchupToPrediction('nba',{...fixture,winProb:null}).error,'missing form probability rejected');
const team76ers={id:'20',displayName:'Philadelphia 76ers',shortDisplayName:'76ers',name:'76ers',nickname:'76ers',abbreviation:'PHI',location:'Philadelphia'};
const teamClippers={id:'12',displayName:'LA Clippers',shortDisplayName:'Clippers',name:'Clippers',nickname:'Clippers',abbreviation:'LAC',location:'Los Angeles'};
const providerVenue=espn.resolveProviderHomeAway(team76ers,teamClippers,'Los Angeles Clippers','Philadelphia 76ers');
assert.ok(providerVenue,'explicit Odds API home/away names should resolve against distinct ESPN team records');
assert.strictEqual(providerVenue.homeTeam.id,'12','Odds API home team must remain home even if ESPN schedule has no shared future event');
assert.strictEqual(providerVenue.awayTeam.id,'20');
assert.strictEqual(espn.resolveProviderHomeAway(team76ers,teamClippers,'Philadelphia 76ers','Philadelphia 76ers'),null,'ambiguous/same-team venue must be rejected');
const montreal={id:'Montreal',displayName:'Montréal Canadiens',shortDisplayName:'Canadiens',name:'Canadiens',nickname:'Canadiens',abbreviation:'MTL',location:'Montréal'};
const dallas={id:'Dallas',displayName:'Dallas Stars',shortDisplayName:'Stars',name:'Stars',nickname:'Stars',abbreviation:'DAL',location:'Dallas'};
const normalizedNhl=espn.resolveProviderHomeAway(montreal,dallas,'Montreal Canadiens','Dallas Stars');
assert.ok(normalizedNhl,'accent-insensitive ESPN team matching should accept Montréal/Montreal');
assert.strictEqual(normalizedNhl.homeTeam.id,'Montreal');
assert.strictEqual(normalizedNhl.awayTeam.id,'Dallas');

async function integration(){
 let payload=null,statusCode=200;
 const res={setHeader(){return this;},status(n){statusCode=n;return this;},json(x){payload=x;return x;}};
 await engine({method:'POST',body:{type:'nba-game',sport:'nba',homeTeam:'Boston Celtics',awayTeam:'New York Knicks',selection:'home',save:false},headers:{}},res);
 assert.strictEqual(statusCode,200);
 assert.strictEqual(payload.ok,true);
 assert.strictEqual(payload.prediction.model,'eliteodds-nba-espn-form-baseline-v1');
 assert.strictEqual(payload.evaluation.grade,'REVIEW','ESPN baseline must remain review');
 assert.strictEqual(payload.audit.dataQuality,'partial');
 assert.ok(payload.dataContext&&payload.dataContext.provider.includes('ESPN'));
 console.log('ESPN model tests passed: NBA/NFL/NHL mapping, venue guard, partial data quality and engine integration');
}
integration().catch(e=>{console.error(e);process.exitCode=1;});
