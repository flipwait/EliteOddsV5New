'use strict';
const assert=require('node:assert/strict');
const {canonical,teamMatches,eventMatches,timeDistanceMs,findMatchOdds}=require('../lib/oddsMatch');
assert.equal(canonical('North Carolina Tar Heels'),'unc');
assert.equal(canonical('UNC'),'unc');
assert.equal(teamMatches('Connecticut Huskies','UConn'),true);
assert.equal(teamMatches('NC State Wolfpack','North Carolina State'),true);
assert.equal(teamMatches('Montréal Canadiens','Montreal Canadiens'),true);
assert.equal(canonical('Montréal Canadiens'),canonical('Montreal Canadiens'));
assert.equal(teamMatches('Miami Dolphins','Miami Hurricanes'),false);
assert.equal(eventMatches({home_team:'North Carolina',away_team:'Duke'},'Duke','UNC'),true);
assert.equal(eventMatches({home_team:'Duke',away_team:'North Carolina State'},'Duke','North Carolina'),false);
assert.equal(timeDistanceMs('2026-12-26T20:00:00Z','2026-12-26T21:00:00Z'),3600000);
(async()=>{
 process.env.THE_ODDS_API_KEY='test-key';
 const originalFetch=global.fetch;
 global.fetch=async()=>({ok:true,json:async()=>[
  {id:'old',home_team:'North Carolina',away_team:'Duke',commence_time:'2026-12-26T20:00:00Z',bookmakers:[{key:'a',markets:[{key:'h2h',outcomes:[{name:'Duke',price:-150},{name:'North Carolina',price:130}]}]}]},
  {id:'target',home_team:'Duke',away_team:'North Carolina',commence_time:'2026-12-27T20:00:00Z',bookmakers:[{key:'b',markets:[{key:'h2h',outcomes:[{name:'Duke',price:-140},{name:'North Carolina',price:120}]}]}]}
 ]});
 const selected=await findMatchOdds('cbb','Duke','UNC',{commenceTime:'2026-12-27T20:30:00Z'});
 assert.equal(selected.available,true);assert.equal(selected.eventId,'target');assert.equal(selected.homeTeam,'Duke');
 const noTime=await findMatchOdds('cbb','Duke','UNC');assert.equal(noTime.available,false);assert.match(noTime.reason,/Multiple events/);
 global.fetch=originalFetch;
 console.log('market matching tests passed: aliases, orientation, false-positive protection, time comparison and ambiguity rejection');
})().catch(e=>{console.error(e);process.exit(1)});
