'use strict';
const { implied, teamMatches } = require('./oddsMatch');

const PROP_MARKETS = {
  nba: ['player_points','player_rebounds','player_assists','player_threes','player_blocks','player_steals','player_turnovers'],
  nfl: ['player_pass_yds','player_rush_yds','player_reception_yds','player_receptions','player_pass_tds','player_anytime_td'],
  nhl: ['player_points','player_goals','player_assists','player_shots_on_goal','player_blocked_shots','player_total_saves'],
  cbb: [], cfb: []
};
const PROP_LEAGUE = {nba:'nba',nfl:'nfl',nhl:'nhl',cbb:'cbb',cfb:'cfb'};
function marketKind(key) {
  if (key === 'h2h') return 'moneyline';
  if (key === 'h2h_h1') return 'moneyline_1h';
  if (/^h2h_q[1-4]$/.test(key)) return `moneyline_${key.slice(-2)}`;
  if (key === 'spreads' || key === 'alternate_spreads' || key === 'spreads_h1' || key === 'spreads_q1' || key === 'spreads_q2' || key === 'spreads_q3' || key === 'spreads_q4') return key === 'spreads' ? 'spread' : key.replace(/s$/,'').replace('spreads_','spread_');
  if (key === 'totals' || key === 'alternate_totals' || key === 'totals_h1' || key === 'totals_q1' || key === 'totals_q2' || key === 'totals_q3' || key === 'totals_q4') return key === 'totals' ? 'total' : key.replace(/s$/,'').replace('totals_','total_');
  if (key === 'team_totals' || key === 'alternate_team_totals') return key === 'team_totals' ? 'team_total' : 'alternate_team_total';
  return key;
}
function marketRows(event) {
  const groups = new Map();
  for (const book of event.bookmakers || []) for (const market of book.markets || []) {
    if (!['h2h_h1','h2h_q1','h2h_q2','h2h_q3','h2h_q4','spreads','alternate_spreads','spreads_h1','spreads_q1','spreads_q2','spreads_q3','spreads_q4','totals','alternate_totals','totals_h1','totals_q1','totals_q2','totals_q3','totals_q4','team_totals','alternate_team_totals'].includes(market.key)) continue;
    const outcomes = market.outcomes || [];
    const byLine = new Map();
    for (const o of outcomes) {
      const line = o.point == null ? '' : String(o.point);
      const isSpread = /spreads/.test(market.key); const isH2h = /^h2h_/.test(market.key); const groupKey = isSpread ? `${market.key}|${Math.abs(Number(o.point)||0)}` : isH2h ? market.key : `${market.key}|${line}|${o.description || ''}`;
      if (!byLine.has(groupKey)) byLine.set(groupKey, []);
      byLine.get(groupKey).push(o);
    }
    for (const [groupKey, os] of byLine) {
      const probabilities = os.map(o => ({name:o.name, description:o.description || null, point:o.point ?? null, price:o.price, p:implied(o.price)})).filter(o=>o.p!=null);
      if (probabilities.length < 2) continue;
      const sum = probabilities.reduce((a,o)=>a+o.p,0);
      if (!(sum>0)) continue;
      for (const o of probabilities) {
        const id = `${groupKey}|${o.name}`;
        if (!groups.has(id)) groups.set(id,{marketType:marketKind(market.key),marketKey:market.key,selection:o.name,description:o.description,point:o.point,prices:[],probabilities:[],latest:null});
        const row=groups.get(id); row.prices.push(o.price); row.probabilities.push(o.p/sum);
        if(book.last_update && (!row.latest || book.last_update>row.latest)) row.latest=book.last_update;
      }
    }
  }
  return [...groups.values()].map(r=>({...r,marketProbability:r.probabilities.sort((a,b)=>a-b)[Math.floor(r.probabilities.length/2)],bookmakerCount:r.probabilities.length,marketPrice:r.prices[0]}));
}
function propOutcomes(event) {
  const rows=[];
  for (const book of event.bookmakers || []) for (const market of book.markets || []) {
    if (!String(market.key||'').startsWith('player_')) continue;
    const outcomes=market.outcomes||[];
    for (const o of outcomes) {
      const line=Number(o.point);
      if (!Number.isFinite(line) || !o.description || !o.name) continue;
      rows.push({marketKey:market.key,player:String(o.description),side:String(o.name),line,price:o.price,bookmaker:book.key,updatedAt:book.last_update||null});
    }
  }
  return rows;
}
function median(values){const a=values.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:null;}

function noVigPropProbability(rawRows, prop) {
  const groups = new Map();
  for (const r of rawRows || []) {
    if (r.marketKey !== prop.marketKey || r.player !== prop.player || Number(r.line) !== Number(prop.line)) continue;
    const side = String(r.side).toLowerCase();
    if (!/^(over|under)$/.test(side)) continue;
    if (!groups.has(r.bookmaker)) groups.set(r.bookmaker, {});
    groups.get(r.bookmaker)[side] = implied(r.price);
  }
  const vals=[];
  const target=String(prop.side).toLowerCase();
  for (const pair of groups.values()) {
    if (pair.over==null || pair.under==null || pair.over+pair.under<=0) continue;
    vals.push(pair[target]/(pair.over+pair.under));
  }
  return median(vals);
}
function aggregateProps(rows){
 const m=new Map();for(const r of rows){const k=[r.marketKey,r.player,r.line,r.side].join('|');if(!m.has(k))m.set(k,{...r,prices:[],bookmakers:new Set(),updates:[]});const x=m.get(k);x.prices.push(r.price);x.bookmakers.add(r.bookmaker);if(r.updatedAt)x.updates.push(r.updatedAt);}
 return [...m.values()].map(x=>({...x,price:median(x.prices),bookmakerCount:x.bookmakers.size,updatedAt:x.updates.sort().at(-1)||null}));
}
module.exports={PROP_MARKETS,PROP_LEAGUE,marketRows,propOutcomes,aggregateProps,noVigPropProbability};
