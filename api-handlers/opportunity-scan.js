'use strict';
const { query, savePrediction } = require('../lib/db');
const { getUser } = require('../lib/auth');
const { getCollegeSeason, findTeamMetrics } = require('../lib/collegeData');
const { predictCbbGame, predictCfbGame } = require('../lib/sportModels');
const { implied, teamMatches } = require('../lib/oddsMatch');
const { matchupForEvent } = require('../lib/espn');
const { getInjuries } = require('../lib/injuryFeed');
const { PROP_MARKETS, marketRows, propOutcomes, aggregateProps, noVigPropProbability } = require('../lib/marketDiscovery');
const { enrichOneGame } = require('../lib/playerProps');
const SPORTS = { nba:'basketball_nba', nfl:'americanfootball_nfl', nhl:'icehockey_nhl', cbb:'basketball_ncaab', cfb:'americanfootball_ncaaf' };
function median(a){const x=a.slice().sort((m,n)=>m-n),k=Math.floor(x.length/2);return x.length?(x.length%2?x[k]:(x[k-1]+x[k])/2):null;}
function eventMarket(event){
 const vals=[]; let homePrice=null,awayPrice=null; let latest=null;
 for(const book of event.bookmakers||[]){
  const m=(book.markets||[]).find(x=>x.key==='h2h'); if(!m)continue;
  const h=(m.outcomes||[]).find(x=>teamMatches(x.name,event.home_team));
  const a=(m.outcomes||[]).find(x=>teamMatches(x.name,event.away_team));
  if(!h||!a)continue; const hp=implied(h.price),ap=implied(a.price); if(hp==null||ap==null||hp+ap<=0)continue;
  vals.push(hp/(hp+ap)); if(homePrice==null){homePrice=h.price;awayPrice=a.price;} if(book.last_update&&(!latest||book.last_update>latest))latest=book.last_update;
 }
 return {probability:median(vals),bookmakerCount:vals.length,homePrice,awayPrice,latest};
}
async function oddsEvents(sport,key){
 const u=new URL(`https://api.the-odds-api.com/v4/sports/${SPORTS[sport]}/odds`);
 u.searchParams.set('regions','us');u.searchParams.set('markets','h2h,spreads,totals');u.searchParams.set('oddsFormat','american');u.searchParams.set('dateFormat','iso');
 const r=await fetch(u,{headers:{Accept:'application/json','x-api-key':key},signal:AbortSignal.timeout(15000)});
 if(!r.ok){const e=new Error(`The Odds API ${sport.toUpperCase()} returned HTTP ${r.status}`);e.status=r.status;throw e;}
 const d=await r.json();return Array.isArray(d)?d:[];
}
async function eventPropOdds(sport,eventId,key){
 const markets=['team_totals','alternate_spreads','alternate_totals',...(PROP_MARKETS[sport]||[])];
 const u=new URL(`https://api.the-odds-api.com/v4/sports/${SPORTS[sport]}/events/${encodeURIComponent(eventId)}/odds`);
 u.searchParams.set('regions','us');u.searchParams.set('markets',markets.join(','));u.searchParams.set('oddsFormat','american');u.searchParams.set('dateFormat','iso');
 const r=await fetch(u,{headers:{Accept:'application/json','x-api-key':key},signal:AbortSignal.timeout(15000)});
 if(!r.ok){const e=new Error(`The Odds API ${sport.toUpperCase()} player props returned HTTP ${r.status}`);e.status=r.status;throw e;}
 const d=await r.json();return d&&Array.isArray(d.bookmakers)?d:[];
}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST only.'});
 let user=null;try{user=await getUser(req);}catch(_){}
 const admin=!!process.env.ELITEODDS_ADMIN_KEY&&req.headers['x-admin-key']===process.env.ELITEODDS_ADMIN_KEY;
 if(!user&&!admin)return res.status(401).json({ok:false,error:'Sign in required.'});
 const key=process.env.THE_ODDS_API_KEY||process.env.ODDS_API_KEY;
 if(!key)return res.status(503).json({ok:false,error:'The Odds API key is not configured.'});
 const selected=Array.isArray(req.body?.sports)?req.body.sports.map(x=>String(x).toLowerCase()).filter(x=>SPORTS[x]):Object.keys(SPORTS);
 if(!selected.length)return res.status(400).json({ok:false,error:'No supported sports selected.'});
 const now=new Date();const summary={sportsScanned:[],eventsChecked:0,opportunitiesSaved:0,predictionsRecorded:0,marketSnapshotsRecorded:0,injurySnapshotsRecorded:0,modelCoverage:{providerBacked:0,espnFormBacked:0,marketOnlyReview:0},marketCoverage:{moneyline:0,spreads:0,totals:0,teamTotals:0,playerProps:0,playerPropProjected:0,playerPropUnmodelled:0},marketDiagnostics:[],modelDiagnostics:[],warnings:[]};
 try{
  const college={};
  for(const injurySport of selected.filter(x=>['nba','nfl'].includes(x))){try{const injuryData=await getInjuries(injurySport);summary.injurySnapshotsRecorded+=Number((injuryData.injuries||[]).length);if(injuryData.configured===false)summary.warnings.push(`${injurySport.toUpperCase()} injury feed not configured; no injury data was added.`);}catch(injuryError){summary.warnings.push(`${injurySport.toUpperCase()} injury snapshot unavailable: ${injuryError.message}`);}}
  for(const s of selected){
   let events=[];
   try{events=await oddsEvents(s,key);}catch(e){summary.warnings.push(e.message);continue;}
   summary.sportsScanned.push(s);summary.eventsChecked+=events.length;
   if((s==='cbb'||s==='cfb')&&!college[s]){try{college[s]=await getCollegeSeason(s,{});}catch(e){summary.warnings.push(`${s.toUpperCase()} model data unavailable: ${e.message}`);}}
   for(const ev of events){
    if(!ev.home_team||!ev.away_team||!ev.id)continue;
    const start=Date.parse(ev.commence_time||'');if(Number.isFinite(start)&&start<Date.now()-6*60*60*1000)continue;
    const market=eventMarket(ev);let modelProb=null,modelName=null,dataQuality='unverified',sampleSize=0,modelData=null,modelDiagnostic=null,modelDiagnosticDetails=null;
    if(college[s]){
     const h=findTeamMetrics(college[s],ev.home_team),a=findTeamMetrics(college[s],ev.away_team);
     if(h&&a){
      const input={homeRating:h.rating,awayRating:a.rating,homeAdvantage:s==='cbb'?35:48};
      if(s==='cbb'&&Number.isFinite(Number(h.netRating))&&Number.isFinite(Number(a.netRating)))input.efficiencyDiff=Number(h.netRating)-Number(a.netRating);
      const pred=s==='cbb'?predictCbbGame(input):predictCfbGame(input);
      modelProb=Number(pred.homeWinProbability);modelName=pred.model||`eliteodds-${s}-rating-baseline`;dataQuality='verified';sampleSize=Math.min(Number(h.games)||0,Number(a.games)||0);
      modelData={prediction:pred,home:{rating:h.rating,games:h.games,netRating:h.netRating??null},away:{rating:a.rating,games:a.games,netRating:a.netRating??null},provider:college[s].provider,season:college[s].season,fetchedAt:college[s].fetchedAt,coverageWarning:college[s].coverageWarning||null};
     }
    } else if(['nba','nfl','nhl'].includes(s)) {
     try {
      const m=await matchupForEvent(s,`${ev.away_team} at ${ev.home_team}`,{homeName:ev.home_team,awayName:ev.away_team});
      let diagnostic='';
      if(!m) diagnostic='ESPN returned no matchup result';
      else if(m.error) diagnostic=`ESPN matchup error: ${m.error}`;
      else if(!m.homeId||!m.awayId) diagnostic='One or both ESPN team IDs could not be matched';
      else if(!m.venueVerified) diagnostic=`Could not verify home/away: ESPN schedule did not confirm the venue and the Odds API event names could not be independently matched to distinct ESPN teams (venue source: ${m.venueSource||'unknown'}). No model probability is produced.`;
      else if(!teamMatches(m.homeName,ev.home_team)||!teamMatches(m.awayName,ev.away_team)) diagnostic=`Team mismatch: ESPN ${m.awayName} at ${m.homeName}; Odds API ${ev.away_team} at ${ev.home_team}`;
      else if(!m.winProb) diagnostic=`ESPN form probability unavailable (form: ${m.formQuality||'unknown'}; note: ${m.formNote||'none'})`;
      if(m&&!m.error&&m.winProb&&m.venueVerified&&teamMatches(m.homeName,ev.home_team)&&teamMatches(m.awayName,ev.away_team)) {
       const hp=Number(m.winProb.homeWinProb),ap=Number(m.winProb.awayWinProb);
       if(Number.isFinite(hp)&&Number.isFinite(ap)&&hp>0&&hp<1&&Math.abs(hp+ap-1)<0.015) {
        modelProb=hp;modelName=`eliteodds-${s}-espn-form-baseline-v1`;dataQuality='partial';
        const hn=Number(m.homeL10&&m.homeL10.n)||Number(m.homeAllL10&&m.homeAllL10.n)||0;
        const an=Number(m.awayL10&&m.awayL10.n)||Number(m.awayAllL10&&m.awayAllL10.n)||0;
        sampleSize=Math.min(hn,an);
        modelData={model:modelName,homeWinProbability:hp,awayWinProbability:ap,home:{team:m.homeName,teamId:m.homeId||null,last10:m.homeL10||null,last5:m.homeL5||null,restDays:m.homeRestDays??null},away:{team:m.awayName,teamId:m.awayId||null,last10:m.awayL10||null,last5:m.awayL5||null,restDays:m.awayRestDays??null},headToHead:m.h2h||null,formQuality:m.formQuality||'unknown',formNote:m.formNote||null,venueVerified:true,provider:'ESPN public site API (unofficial) + The Odds API event home/away fields',providerStatus:'unofficial_public_endpoint',venueSource:m.venueSource||'unknown',venueEvidence:m.venueEvidence||null,fetchedAt:m.fetchedAt||new Date().toISOString(),warning:'Unvalidated ESPN form baseline. No injury, lineup, QB or goalie adjustment is applied.'};
       } else diagnostic='ESPN returned an invalid or non-normalized probability pair';
      }
      modelDiagnostic=diagnostic||null;
      if (!modelDiagnostic && !modelProb) modelDiagnostic='Model unavailable: no verified team match, venue confirmation, or usable form probability was returned.';
      modelDiagnosticDetails=m?{
       sport:s,event:`${ev.away_team} at ${ev.home_team}`,reason:modelDiagnostic,
       oddsHome:ev.home_team,oddsAway:ev.away_team,
       espnHome:m.homeName||null,espnAway:m.awayName||null,
       espnHomeId:m.homeId||null,espnAwayId:m.awayId||null,
       venueVerified:!!m.venueVerified,venueSource:m.venueSource||null,
       venueEvidence:m.venueEvidence||null,formQuality:m.formQuality||null,
       formNote:m.formNote||null,homeSample:Number(m.homeL10&&m.homeL10.n)||Number(m.homeAllL10&&m.homeAllL10.n)||0,
       awaySample:Number(m.awayL10&&m.awayL10.n)||Number(m.awayAllL10&&m.awayAllL10.n)||0,
       fetchedAt:m.fetchedAt||null
      }:{sport:s,event:`${ev.away_team} at ${ev.home_team}`,reason:modelDiagnostic || 'Model unavailable: ESPN matchup diagnostics returned no usable result.',stage:'espn-matchup'};
      if(diagnostic && summary.modelDiagnostics.length<100) summary.modelDiagnostics.push({sport:s,event:`${ev.away_team} at ${ev.home_team}`,reason:diagnostic,espnHome:m&&m.homeName||null,espnAway:m&&m.awayName||null,espnHomeId:m&&m.homeId||null,espnAwayId:m&&m.awayId||null,venueVerified:!!(m&&m.venueVerified),venueSource:m&&m.venueSource||null,formQuality:m&&m.formQuality||null,formNote:m&&m.formNote||null});
     } catch(e) {
      modelDiagnostic=`ESPN request failed: ${e.message}`;
      modelDiagnosticDetails={sport:s,event:`${ev.away_team} at ${ev.home_team}`,reason:modelDiagnostic || 'Model unavailable: ESPN request failed without a diagnostic message.',stage:'espn-request'};
      if(summary.modelDiagnostics.length<100)summary.modelDiagnostics.push({sport:s,event:`${ev.away_team} at ${ev.home_team}`,reason:modelDiagnostic || 'Model unavailable: ESPN request failed without a diagnostic message.',stage:'espn-request'});
      summary.warnings.push(`${s.toUpperCase()} ESPN model unavailable for ${ev.away_team} at ${ev.home_team}: ${e.message}`);
     }
    }
    const marketHome=market.probability==null?null:Number(market.probability.toFixed(4));
    // Preserve one auditable model record per event per manual scan. These records
    // are exploratory evidence only; A/B grades remain locked until independent validation.
    if(modelProb!=null && Number.isFinite(modelProb) && modelProb>0 && modelProb<1) {
     const favoredSide=modelProb>=0.5?'home':'away';
     const favoredProbability=favoredSide==='home'?modelProb:1-modelProb;
     const favoredMarket=marketHome==null?null:(favoredSide==='home'?marketHome:1-marketHome);
     try {
      await savePrediction({
       sport:s,model:modelName||`eliteodds-${s}-baseline`,marketType:'moneyline',eventId:String(ev.id),
       subject:`${ev.away_team} at ${ev.home_team}`,selection:favoredSide,
       input:{recordOrigin:'automated_scan',provider:'The Odds API',providerEventId:String(ev.id),homeTeam:ev.home_team,awayTeam:ev.away_team,commenceTime:ev.commence_time||null,dataQuality,modelInputs:modelData,market:{homeNoVigProbability:marketHome,selectedNoVigProbability:favoredMarket,bookmakerCount:market.bookmakerCount,latestBookUpdate:market.latest}},
       prediction:{model:modelName,modelData,modelDiagnostic,probabilityMeaning:'model probability for the selected model-favored side; not calibrated or independently validated'},
       modelProbability:favoredProbability,marketProbability:favoredMarket,confidence:null,dataQuality,
       recordOrigin:'automated_scan',validationEligible:!!(favoredMarket!=null && ev.id && Number.isFinite(Date.parse(ev.commence_time||'')) && Date.parse(ev.commence_time)>now.getTime() && ['verified','partial'].includes(dataQuality)),
       sourceMetadata:{provider:'The Odds API + ESPN/college adapter',eventId:String(ev.id),capturedAt:now.toISOString(),oddsUpdatedAt:market.latest||null,statisticsUpdatedAt:modelData?.fetchedAt||null}
      });
      summary.predictionsRecorded=(summary.predictionsRecorded||0)+1;
     } catch(saveErr) { summary.warnings.push(`Prediction history save failed for ${ev.away_team} at ${ev.home_team}: ${saveErr.message}`); }
    }
    if(marketHome!=null) {
     try {
      await query(`INSERT INTO market_snapshots(provider,market_id,sport,event_id,yes_price,no_price,source_timestamp,captured_at,raw_data)
       VALUES('the-odds-api-consensus',$1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
       [`${ev.id}:moneyline:home`,s,String(ev.id),marketHome,1-marketHome,market.latest||null,now.toISOString(),JSON.stringify({market:'h2h',probabilityType:'median no-vig home probability derived from bookmaker pairs',bookmakerCount:market.bookmakerCount,homeTeam:ev.home_team,awayTeam:ev.away_team,homeAmericanPrice:market.homePrice,awayAmericanPrice:market.awayPrice,source:'The Odds API',sourceTimestamp:market.latest||null})]);
      summary.marketSnapshotsRecorded=(summary.marketSnapshotsRecorded||0)+1;
     } catch(snapshotErr) { summary.warnings.push(`Market snapshot save failed for ${ev.away_team} at ${ev.home_team}: ${snapshotErr.message}`); }
    }
    for(const side of ['home','away']){
     const selectedModel=modelProb==null?null:(side==='home'?modelProb:Number((1-modelProb).toFixed(4)));
     const marketProb=marketHome==null?null:(side==='home'?marketHome:Number((1-marketHome).toFixed(4)));
     const edge=selectedModel==null||marketProb==null?null:Number(((selectedModel-marketProb)*100).toFixed(2));
     const grade='REVIEW';
     const status='review';
     const selectedTeam=side==='home'?ev.home_team:ev.away_team;
     const opportunityKey=`auto:${s}:${ev.id}:moneyline:${side}`;
     const eventName=`${ev.away_team} at ${ev.home_team}`;
     const modelDiagnostics = modelDiagnosticDetails;
    const explanation={modelName,modelData,modelDiagnostic,modelDiagnostics,selection:side,selectedTeam,market:{provider:'The Odds API',market:'h2h',noVigHomeProbability:marketHome,noVigSelectedProbability:marketProb,bookmakerCount:market.bookmakerCount,latestBookUpdate:market.latest,selectedAmericanPrice:side==='home'?market.homePrice:market.awayPrice},edgePp:edge,reason:modelProb==null?(modelDiagnostic||'Model unavailable: no verified provider-backed probability was produced.'):'Baseline model is not independently calibrated; review only.',commenceTime:ev.commence_time,statisticsFetchedAt:modelData?.fetchedAt||null,oddsFetchedAt:now.toISOString(),sampleSize};
     await query(`INSERT INTO elite_opportunities(opportunity_key,sport,market_type,event_id,event_name,subject,selection,grade,score,model_probability,market_probability,edge_pp,market_price,smart_money,data_quality,source,status,explanation,expires_at)
       VALUES($1,$2,'moneyline',$3,$4,$4,$5,$6,NULL,$7,$8,$9,$10,'NEUTRAL',$11,'The Odds API + provider model',$12,$13::jsonb,$14)
       ON CONFLICT(opportunity_key) DO UPDATE SET selection=EXCLUDED.selection,model_probability=EXCLUDED.model_probability,market_probability=EXCLUDED.market_probability,edge_pp=EXCLUDED.edge_pp,market_price=EXCLUDED.market_price,data_quality=EXCLUDED.data_quality,status=EXCLUDED.status,source=EXCLUDED.source,explanation=EXCLUDED.explanation,expires_at=EXCLUDED.expires_at,updated_at=NOW()
       RETURNING id`,[opportunityKey,s,String(ev.id),eventName,selectedTeam,grade,selectedModel,marketProb,edge,side==='home'?market.homePrice:market.awayPrice,dataQuality,status,JSON.stringify(explanation),ev.commence_time||null]);
     summary.opportunitiesSaved++;
    }
    // Discover full-game spreads, totals and team totals. These are market-only REVIEW
    // records until a separately validated market-specific model exists.
    const discovered=marketRows(ev);
    for(const row of discovered){
     const baseType=row.marketType;
     const label=row.description?`${row.description} ${row.selection}`:row.selection;
     const keyPart=String(row.point==null?'na':row.point).replace(/[^0-9.-]/g,'');
     const oppKey=`auto:${s}:${ev.id}:${baseType}:${keyPart}:${String(label).toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
     const exp={marketOnly:true,modelStatus:'NOT_MODELLED',reason:'Market discovered, but a validated spread/total/team-total probability model is not active. No model edge or pick is produced.',market:{provider:'The Odds API',key:row.marketKey,selection:row.selection,description:row.description||null,line:row.point,consensusImpliedProbability:row.marketProbability,bookmakerCount:row.bookmakerCount,latestUpdate:row.latest},commenceTime:ev.commence_time};
     await query(`INSERT INTO elite_opportunities(opportunity_key,sport,market_type,event_id,event_name,subject,selection,grade,score,model_probability,market_probability,edge_pp,market_price,smart_money,data_quality,source,status,explanation,expires_at) VALUES($1,$2,$3,$4,$5,$5,$6,'REVIEW',NULL,NULL,$7,NULL,$8,'UNKNOWN','market_only','The Odds API market discovery','review',$9::jsonb,$10) ON CONFLICT(opportunity_key) DO UPDATE SET market_probability=EXCLUDED.market_probability,market_price=EXCLUDED.market_price,data_quality=EXCLUDED.data_quality,explanation=EXCLUDED.explanation,expires_at=EXCLUDED.expires_at,updated_at=NOW()`,[oppKey,s,baseType,String(ev.id),`${ev.away_team} at ${ev.home_team}`,label,row.marketProbability,row.marketPrice,JSON.stringify(exp),ev.commence_time||null]);
     summary.opportunitiesSaved++;summary.marketCoverage[baseType.includes('spread')?'spreads':baseType.includes('total')&&!baseType.includes('team')?'totals':'teamTotals']++;
    }
    if(modelProb==null)summary.modelCoverage.marketOnlyReview++;else if(['nba','nfl','nhl'].includes(s))summary.modelCoverage.espnFormBacked++;else summary.modelCoverage.providerBacked++;
   }
   // Event-level player-prop requests are bounded to three upcoming events per sport
   // to protect the Odds API quota. Unsupported college prop markets are reported explicitly.
   const propEligible=events.filter(ev=>ev.id && (!Number.isFinite(Date.parse(ev.commence_time||'')) || Date.parse(ev.commence_time)>Date.now())).slice(0,3);
   if(!(PROP_MARKETS[s]||[]).length){summary.marketDiagnostics.push({sport:s,market:'player_props',status:'NOT_AVAILABLE_FOR_PROVIDER',detail:'The configured Odds API player-prop market list is not enabled for this college sport.'});}
   for(const ev of propEligible){
    try{
     const propEvent=await eventPropOdds(s,ev.id,key);
     for(const row of marketRows(propEvent).filter(x=>String(x.marketType).startsWith('alternate_')||x.marketType==='team_total')){const label=row.description?`${row.description} ${row.selection}`:row.selection;const lineKey=String(row.point==null?'na':row.point).replace(/[^0-9.-]/g,'');const oppKey=`auto:${s}:${ev.id}:${row.marketType}:${lineKey}:${String(label).toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;const detail={marketOnly:true,modelStatus:'NOT_MODELLED',reason:'Alternate line discovered; no validated alternate-line probability model is active.',market:{provider:'The Odds API',key:row.marketKey,selection:row.selection,line:row.point,consensusImpliedProbability:row.marketProbability,bookmakerCount:row.bookmakerCount,latestUpdate:row.latest}};await query(`INSERT INTO elite_opportunities(opportunity_key,sport,market_type,event_id,event_name,subject,selection,grade,score,model_probability,market_probability,edge_pp,market_price,smart_money,data_quality,source,status,explanation,expires_at) VALUES($1,$2,$3,$4,$5,$5,$6,'REVIEW',NULL,NULL,$7,NULL,$8,'UNKNOWN','market_only','The Odds API alternate-line discovery','review',$9::jsonb,$10) ON CONFLICT(opportunity_key) DO UPDATE SET market_probability=EXCLUDED.market_probability,market_price=EXCLUDED.market_price,explanation=EXCLUDED.explanation,expires_at=EXCLUDED.expires_at,updated_at=NOW()`,[oppKey,s,String(ev.id),row.marketType,`${ev.away_team} at ${ev.home_team}`,label,row.marketProbability,row.marketPrice,JSON.stringify(detail),ev.commence_time||null]);summary.opportunitiesSaved++;if(row.marketType==='team_total')summary.marketCoverage.teamTotals++;else summary.marketCoverage.spreads++;}
     const raw=propOutcomes(propEvent);const props=aggregateProps(raw);
     if(!props.length)summary.marketDiagnostics.push({sport:s,event:`${ev.away_team} at ${ev.home_team}`,market:'player_props',status:'NO_PLAYER_PROP_MARKETS_RETURNED',detail:'Provider returned no supported player-prop outcomes for this event.'});
     for(const prop of props){
      const propType=({player_points:'player_pts',player_rebounds:'player_reb',player_assists:'player_ast',player_threes:'player_threes',player_blocks:'player_blocks',player_steals:'player_steals',player_turnovers:'player_to',player_pass_yds:'player_pass_yds',player_rush_yds:'player_rush_yds',player_reception_yds:'player_rec_yds',player_receptions:'player_receptions',player_pass_tds:'player_atd',player_anytime_td:'player_atd',player_goals:'player_goals',player_shots_on_goal:'player_shots',player_total_saves:'player_saves',player_blocked_shots:'player_blocks'})[prop.marketKey]||prop.marketKey;
      const card={title:`${prop.player} ${prop.side} ${prop.line}`,question:`${prop.player} ${prop.side} ${prop.line}`,marketType:propType,league:s,line:prop.line,eventTitle:`${ev.away_team} at ${ev.home_team}`,startTime:ev.commence_time};
      await enrichOneGame(card,s);
      const projected=card.playerProp&&card.playerProp.ok&&Number.isFinite(Number(card.playerProp.projection));
      const side=String(prop.side).toLowerCase();
      const direction=/over|yes/.test(side)?'over':/under|no/.test(side)?'under':null;
      const modelPick=projected&&direction? (direction==='over'?'projection_over':'projection_under'):null;
      const diff=projected&&direction?Number((direction==='over'?card.playerProp.projection-prop.line:prop.line-card.playerProp.projection).toFixed(2)):null;
      const marketProb=noVigPropProbability(raw,prop);
      const values=Array.isArray(card.playerProp?.recentValues)?card.playerProp.recentValues:[];
      const isOver=/over|yes/i.test(prop.side);
      const usable=values.filter(v=>Number(v)!==Number(prop.line));
      const wins=usable.filter(v=>isOver?Number(v)>Number(prop.line):Number(v)<Number(prop.line)).length;
      const modelProb=projected&&usable.length>=5?Number(((wins+1)/(usable.length+2)).toFixed(4)):null;
      const edgePp=modelProb!=null&&marketProb!=null?Number(((modelProb-marketProb)*100).toFixed(2)):null;
      const decimalOdds=Number(prop.price)>0?1+Number(prop.price)/100:1+100/Math.abs(Number(prop.price));
      const evPct=modelProb!=null&&Number.isFinite(decimalOdds)?Number(((modelProb*decimalOdds-1)*100).toFixed(2)):null;
      const idKey=`auto:${s}:${ev.id}:player_prop:${prop.marketKey}:${prop.player.toLowerCase().replace(/[^a-z0-9]+/g,'-')}:${prop.line}:${direction||side}`;
      const detail={marketOnly:modelProb==null,modelStatus:modelProb!=null?'UNVALIDATED_EMPIRICAL_LAST20':projected?'PROJECTION_ONLY_INSUFFICIENT_SAMPLE':'PLAYER_PROJECTION_UNAVAILABLE',reason:modelProb!=null?'Unvalidated empirical last-20 game hit rate with Laplace smoothing. This is a baseline, not a calibrated or independently validated player-prop model.':projected?'Projection available but fewer than five non-push game-log results; no probability or edge is published.':'No trustworthy player projection was available; no pick is generated.',player:{name:prop.player,projection:projected?card.playerProp.projection:null,line:prop.line,marketSide:prop.side,projectionSource:card.playerProp?.source||null,sampleN:card.playerProp?.sampleN||0,recentValues:values,last5:card.playerProp?.L5||null,last10:card.playerProp?.L10||null,season:card.playerProp?.season||null,minutesAverage:card.playerProp?.minutesAvg??null,role:card.playerProp?.role||null,restDays:card.playerProp?.restDays??null,statKeys:card.playerProp?.statKeys||null,projectionDifference:diff,provider:'ESPN public site API (unofficial)'},market:{provider:'The Odds API',key:prop.marketKey,side:prop.side,americanPrice:prop.price,noVigProbability:marketProb,bookmakerCount:prop.bookmakerCount,latestUpdate:prop.updatedAt},model:{name:'eliteodds-player-prop-last20-empirical-v1',probability:modelProb,edgePp,expectedValuePct:evPct,method:'Laplace-smoothed empirical frequency from up to 20 recent ESPN game-log results; pushes excluded',sampleN:usable.length,validated:false},event:{id:String(ev.id),name:`${ev.away_team} at ${ev.home_team}`,start:ev.commence_time},modelPick:edgePp!=null&&edgePp>0?direction:null};
      await query(`INSERT INTO elite_opportunities(opportunity_key,sport,market_type,event_id,event_name,subject,selection,grade,score,model_probability,market_probability,edge_pp,market_price,smart_money,data_quality,source,status,explanation,expires_at) VALUES($1,$2,'player_prop',$3,$4,$5,$6,'REVIEW',NULL,$7,$8,$9,$10,'UNKNOWN',$11,'The Odds API + ESPN player game log','review',$12::jsonb,$13) ON CONFLICT(opportunity_key) DO UPDATE SET market_probability=EXCLUDED.market_probability,market_price=EXCLUDED.market_price,data_quality=EXCLUDED.data_quality,explanation=EXCLUDED.explanation,expires_at=EXCLUDED.expires_at,updated_at=NOW()`,[idKey,s,String(ev.id),`${ev.away_team} at ${ev.home_team}`,prop.player,`${prop.side} ${prop.line}`,modelProb,marketProb,edgePp,prop.price,modelProb!=null?'partial':'market_only',JSON.stringify(detail),ev.commence_time||null]);
      summary.opportunitiesSaved++;summary.marketCoverage.playerProps++;if(modelProb!=null)summary.marketCoverage.playerPropProjected++;else summary.marketCoverage.playerPropUnmodelled++;
     }
    }catch(propErr){summary.marketDiagnostics.push({sport:s,event:`${ev.away_team} at ${ev.home_team}`,market:'player_props',status:'PROVIDER_UNAVAILABLE_OR_UNSUPPORTED',detail:propErr.message});}
   }
  }
  if(user){try{await query(`INSERT INTO eo_scan_runs(user_id,mode,sports,events_checked,opportunities_saved,warnings,completed_at) VALUES($1,'manual',$2,$3,$4,$5::jsonb,NOW())`,[user.id,selected,summary.eventsChecked,summary.opportunitiesSaved,JSON.stringify(summary.warnings)]);}catch(e){summary.warnings.push(`Scan results were saved, but scan-audit logging failed: ${e.message}. Check that migration 008_opportunity_automation_audit.sql has been run once.`);}}
  return res.status(200).json({ok:true,mode:'manual',startedAt:now.toISOString(),completedAt:new Date().toISOString(),...summary,note:'Scanned upcoming sportsbook moneylines plus discovered spreads, totals and team totals. Player props are requested for up to three events per sport; available ESPN player game logs produce unvalidated empirical last-20 probabilities with no grade unlock; insufficient samples remain projection-only REVIEW. Markets without a model remain market-only REVIEW. NBA/NFL/NHL use ESPN team-form data only after both team identities are matched and venue is verified either by a shared ESPN schedule event or by the Odds API event explicit home_team/away_team fields. ESPN is unofficial. Failed checks are recorded per event in modelDiagnostics and in each opportunity explanation. ESPN is unofficial and classified partial. CBB/CFB use their college data adapters. Every generated item remains REVIEW because baselines are not independently validated. No bets were placed.'});
 }catch(e){return res.status(503).json({ok:false,error:'Opportunity scan could not complete.',detail:e.message,partial:summary});}
};

module.exports.eventMarket=eventMarket;
module.exports.median=median;
