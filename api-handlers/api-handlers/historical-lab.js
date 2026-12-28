'use strict';
const { query } = require('../lib/db');
const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard';
function ymd(d) { return `${d.getUTCFullYear()}${String(d.getUTCMonth()+1).padStart(2,'0')}${String(d.getUTCDate()).padStart(2,'0')}`; }
function seasonStart(now) { const y = now.getUTCMonth() >= 9 ? now.getUTCFullYear() : now.getUTCFullYear()-1; return new Date(Date.UTC(y,9,20)); }
function teamId(c) { return c && c.team && c.team.id != null ? String(c.team.id) : null; }
function normalizeEvent(e, fetchedAt) {
  const c = e.competitions && e.competitions[0];
  if (!c || !Array.isArray(c.competitors)) return null;
  const h = c.competitors.find(x => x.homeAway === 'home');
  const a = c.competitors.find(x => x.homeAway === 'away');
  const hs = Number(h && h.score), as = Number(a && a.score);
  const status = e.status && e.status.type && e.status.type.name || '';
  const completed = !!(e.status && e.status.type && e.status.type.completed) || status === 'STATUS_FINAL';
  const date = new Date(e.date || '');
  if (!h || !a || !Number.isFinite(hs) || !Number.isFinite(as) || !Number.isFinite(date.getTime()) || !completed) return null;
  return {
    sport:'nba', provider:'espn', eventId:String(e.id), eventDate:date.toISOString(),
    season:String((e.season && e.season.year) || date.getUTCFullYear()),
    homeTeam:h.team && (h.team.displayName || h.team.name) || 'Unknown', homeTeamId:teamId(h),
    awayTeam:a.team && (a.team.displayName || a.team.name) || 'Unknown', awayTeamId:teamId(a),
    homeScore:hs, awayScore:as, status:status || 'STATUS_FINAL',
    neutralSite:c.neutralSite == null ? null : !!c.neutralSite,
    rawData:e, sourceFetchedAt:fetchedAt
  };
}
async function getStatus() {
  const result = await query(`SELECT event_id, event_date, home_team, home_team_id, away_team, away_team_id,
    home_score, away_score, neutral_site, raw_data
    FROM historical_games WHERE sport='nba' AND provider='espn' ORDER BY event_date DESC`);
  const teams = new Map();
  for (const g of result.rows) {
    for (const side of ['home','away']) {
      const id = g[`${side}_team_id`] || g[`${side}_team`];
      if (!teams.has(id)) teams.set(id,{teamId:g[`${side}_team_id`],team:g[`${side}_team`],games:[]});
      const won = side==='home' ? g.home_score>g.away_score : g.away_score>g.home_score;
      const pf = Number(g[`${side}_score`]), pa = Number(g[side==='home'?'away_score':'home_score']);
      teams.get(id).games.push({date:g.event_date,opponent:g[side==='home'?'away_team':'home_team'],home:side==='home',pointsFor:pf,pointsAgainst:pa,margin:pf-pa,win:won,eventId:g.event_id});
    }
  }
  const profiles = [...teams.values()].map(t=>{
    const games=t.games.sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,20);
    const n=games.length, wins=games.filter(x=>x.win).length;
    const avg=(k)=>n?Number((games.reduce((s,x)=>s+x[k],0)/n).toFixed(2)):null;
    const home=games.filter(x=>x.home), away=games.filter(x=>!x.home);
    const split=(arr)=>({games:arr.length,wins:arr.filter(x=>x.win).length,pointsFor:arr.length?Number((arr.reduce((s,x)=>s+x.pointsFor,0)/arr.length).toFixed(2)):null,pointsAgainst:arr.length?Number((arr.reduce((s,x)=>s+x.pointsAgainst,0)/arr.length).toFixed(2)):null});
    return {team:t.team,teamId:t.teamId,games:n,wins,losses:n-wins,winRate:n?Number((wins/n).toFixed(3)):null,pointsFor:avg('pointsFor'),pointsAgainst:avg('pointsAgainst'),averageMargin:avg('margin'),home:split(home),away:split(away),last20:games};
  }).sort((a,b)=>(b.winRate??-1)-(a.winRate??-1));
  const all=profiles.flatMap(t=>t.last20.map(g=>g.eventId));
  return {ok:true,sport:'nba',provider:'ESPN unofficial public endpoint',storedGames:result.rows.length,teamCount:profiles.length,targetGamesPerTeam:20,teams:profiles,leagueAverages:{teamProfiles:profiles.length,averageWinRate:profiles.length?Number((profiles.reduce((s,t)=>s+(t.winRate||0),0)/profiles.length).toFixed(3)):null,averagePointsFor:profiles.length?Number((profiles.reduce((s,t)=>s+(t.pointsFor||0),0)/profiles.length).toFixed(2)):null,averagePointsAgainst:profiles.length?Number((profiles.reduce((s,t)=>s+(t.pointsAgainst||0),0)/profiles.length).toFixed(2)):null},note:'Each profile uses up to its 20 most recent completed stored games. Profiles may overlap because one game contributes to both teams. This is descriptive history, not a validated prediction model.'};
}
module.exports = async function(req,res) {
  res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method==='GET') {
    try { return res.status(200).json(await getStatus()); }
    catch(e) { return res.status(503).json({ok:false,error:'Historical NBA data unavailable. Apply migration 009 first.',detail:e.message}); }
  }
  if (req.method!=='POST') { res.setHeader('Allow','GET, POST'); return res.status(405).json({ok:false,error:'Use GET for history or authenticated POST to import.'}); }
  const adminKey=process.env.ELITEODDS_ADMIN_KEY;
  if (!adminKey || req.headers['x-admin-key']!==adminKey) return res.status(401).json({ok:false,error:'Admin authorization required.'});
  try {
    const now=new Date(), from=seasonStart(now), fetchedAt=now.toISOString();
    // ESPN's Site scoreboard reliably accepts one month per request; date-range
    // strings can be rejected. Fetch month buckets and deduplicate by event ID.
    const monthBuckets=[]; const cursor=new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth(),1));
    while(cursor<=now){monthBuckets.push(`${cursor.getUTCFullYear()}${String(cursor.getUTCMonth()+1).padStart(2,'0')}`);cursor.setUTCMonth(cursor.getUTCMonth()+1);}
    const eventMap=new Map();
    for(const month of monthBuckets){
      const url=new URL(ESPN_BASE);url.searchParams.set('dates',month);url.searchParams.set('limit','500');
      const response=await fetch(url.toString(),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
      if(!response.ok) throw new Error(`ESPN scoreboard returned HTTP ${response.status} for ${month}.`);
      const payload=await response.json();
      for(const event of (Array.isArray(payload.events)?payload.events:[])) if(event&&event.id) eventMap.set(String(event.id),event);
    }
    const events=[...eventMap.values()];
    const normalized=events.map(e=>normalizeEvent(e,fetchedAt)).filter(Boolean);
    const teamGames=new Map();
    for(const g of normalized) for(const side of ['home','away']) { const id=g[`${side}TeamId`]; if(!id)continue; if(!teamGames.has(id))teamGames.set(id,[]); teamGames.get(id).push(g); }
    const wanted=new Set();
    for(const games of teamGames.values()) games.sort((a,b)=>new Date(b.eventDate)-new Date(a.eventDate)).slice(0,20).forEach(g=>wanted.add(g.eventId));
    const selected=normalized.filter(g=>wanted.has(g.eventId));
    let inserted=0,updated=0;
    for(const g of selected) {
      const r=await query(`INSERT INTO historical_games(sport,provider,event_id,event_date,season,home_team,home_team_id,away_team,away_team_id,home_score,away_score,status,neutral_site,raw_data,source_fetched_at)
        VALUES('nba','espn',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13)
        ON CONFLICT(sport,provider,event_id) DO UPDATE SET event_date=EXCLUDED.event_date,home_score=EXCLUDED.home_score,away_score=EXCLUDED.away_score,status=EXCLUDED.status,raw_data=EXCLUDED.raw_data,source_fetched_at=EXCLUDED.source_fetched_at
        RETURNING (xmax=0) AS inserted`,[g.eventId,g.eventDate,g.season,g.homeTeam,g.homeTeamId,g.awayTeam,g.awayTeamId,g.homeScore,g.awayScore,g.status,g.neutralSite,JSON.stringify(g.rawData),g.sourceFetchedAt]);
      if(r.rows[0]&&r.rows[0].inserted)inserted++;else updated++;
    }
    const status=await getStatus();
    return res.status(200).json({ok:true,provider:'ESPN unofficial public endpoint',dateRange:{from:ymd(from),to:ymd(now),monthsRequested:monthBuckets},scoreboardEvents:events.length,completedEvents:normalized.length,selectedUniqueGames:selected.length,inserted,updated,storedGames:status.storedGames,teamCount:status.teamCount,teams:status.teams.map(t=>({team:t.team,teamId:t.teamId,games:t.games})),note:'Imported completed scoreboard results only. Up to 20 latest games are used per team; overlapping games are stored once. Scoreboard history does not include full player box scores or historical sportsbook odds.'});
  } catch(e) { return res.status(502).json({ok:false,error:'NBA historical import failed.',detail:e.message}); }
};

module.exports.normalizeEvent = normalizeEvent;
module.exports.seasonStart = seasonStart;
module.exports.ymd = ymd;
