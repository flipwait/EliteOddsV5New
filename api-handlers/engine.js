'use strict';
const { savePrediction } = require('../lib/db');
const { getUser } = require('../lib/auth');
const { assessSignal } = require('../lib/intelligence');
const { predictProp, predictGame } = require('../lib/modelEngine');
const { predictNbaGame, predictNflGame, predictNhlGame, predictCbbGame, predictCfbGame, predictSportProp } = require('../lib/sportModels');
const { getCollegeSeason, findTeamMetrics } = require('../lib/collegeData');
const { findMatchOdds, teamMatches } = require('../lib/oddsMatch');
const { matchupForEvent } = require('../lib/espn');
const ENGINE_VERSION = '5.21.2';
const BUILD_ID = 'v5.21.2-player-prop-market-discovery-response-fix-20270101';
const BUILD_DATE = '2026-12-29';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function normalizeRequestBody(req) {
 let body = req && req.body;
 if (typeof body === 'string') {
  try { body = JSON.parse(body); } catch (_) { return {}; }
 }
 if (Buffer.isBuffer(body)) {
  try { body = JSON.parse(body.toString('utf8')); } catch (_) { return {}; }
 }
 if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
 // Some HTTP clients/proxies wrap the submitted JSON in a common envelope.
 for (const key of ['body','data','payload']) {
  let nested = body[key];
  if (typeof nested === 'string') {
   try { nested = JSON.parse(nested); } catch (_) { nested = null; }
  }
  if (nested && typeof nested === 'object' && !Array.isArray(nested) && nested.type) return nested;
 }
 return body;
}

/**
 * Convert the ESPN schedule-derived form summary into an explicit, auditable
 * baseline prediction. ESPN's public site API is unofficial; therefore this
 * feed is classified as partial (not a licensed/guaranteed provider) and can
 * never unlock A/B grades. Venue must be confirmed by ESPN schedule data.
 */
function mapEspnMatchupToPrediction(sport, matchup) {
 const key=String(sport||'').toLowerCase();
 if(!['nba','nfl','nhl'].includes(key)) return {error:'ESPN automatic model is only configured for NBA, NFL and NHL.'};
 if(!matchup||matchup.error||!matchup.winProb) return {error:matchup&&matchup.error||'ESPN did not return a usable form probability.'};
 if(!matchup.venueVerified) return {error:'ESPN could not independently verify the home/away venue; refusing to assign sides.'};
 const homeN=Number(matchup.homeL10&&matchup.homeL10.n)||0;
 const awayN=Number(matchup.awayL10&&matchup.awayL10.n)||0;
 const homeAllN=Number(matchup.homeAllL10&&matchup.homeAllL10.n)||0;
 const awayAllN=Number(matchup.awayAllL10&&matchup.awayAllL10.n)||0;
 const sampleSize=Math.min(homeN||homeAllN,awayN||awayAllN);
 const hp=Number(matchup.winProb.homeWinProb);
 const ap=Number(matchup.winProb.awayWinProb);
 if(!Number.isFinite(hp)||!Number.isFinite(ap)||hp<=0||hp>=1||ap<=0||ap>=1||Math.abs((hp+ap)-1)>.015) return {error:'ESPN form output failed probability validation.'};
 const formQuality=String(matchup.formQuality||'none');
 const prediction={
  available:true,
  model:`eliteodds-${key}-espn-form-baseline-v1`,
  homeWinProbability:Number(hp.toFixed(4)),
  awayWinProbability:Number(ap.toFixed(4)),
  confidence:Math.round(clamp(42+Math.min(sampleSize,10)*1.5,42,57)),
  sampleSize,
  formQuality,
  featureAdjustments:{
   homeLast10:matchup.homeL10||null,awayLast10:matchup.awayL10||null,
   homeLast5:matchup.homeL5||null,awayLast5:matchup.awayL5||null,
   homeRestDays:matchup.homeRestDays??null,awayRestDays:matchup.awayRestDays??null,
   headToHead:matchup.h2h||null,logit:matchup.winProb.logit??null,components:matchup.winProb.parts||[]
  },
  assumptions:['ESPN schedule-derived recent form and home/away splits','ESPN-confirmed venue required','No unverified injury, lineup, QB or goalie adjustment is applied','Baseline is not independently calibrated or validated'],
  warning:'ESPN public site endpoints are unofficial and may change. This form baseline is not a trained or validated betting probability; A/B grades remain disabled.'
 };
 return {
  prediction,sampleSize,dataQuality:'partial',
  dataContext:{sport:key,provider:'ESPN public site API (unofficial)',providerStatus:'unofficial_public_endpoint',sourceUrl:'https://site.api.espn.com/apis/site/v2/sports/'+({nba:'basketball/nba',nfl:'football/nfl',nhl:'hockey/nhl'}[key])+'/teams',fetchedAt:matchup.fetchedAt||new Date().toISOString(),home:{team:matchup.homeName,last10:matchup.homeL10||null,last5:matchup.homeL5||null,restDays:matchup.homeRestDays??null},away:{team:matchup.awayName,last10:matchup.awayL10||null,last5:matchup.awayL5||null,restDays:matchup.awayRestDays??null},headToHead:matchup.h2h||null,venueVerified:true,venueSource:matchup.venueSource||'espn-schedule',formQuality,formNote:matchup.formNote||null,formPriorSeason:!!matchup.formPriorSeason,latestGameStart:matchup.espnGameStart||null}
 };
}

async function buildEspnPrediction(sport,b){
 const home=String(b.homeTeam||b.home||'').trim(),away=String(b.awayTeam||b.away||'').trim();
 if(!home||!away)return {error:'homeTeam and awayTeam are required for automatic ESPN model inputs.'};
 const matchup=await matchupForEvent(sport,`${away} at ${home}`);
 if(!matchup||matchup.error)return {error:'ESPN matchup data could not be retrieved.',details:matchup&&matchup.error||null};
 if(!teamMatches(matchup.homeName,home)||!teamMatches(matchup.awayName,away))return {error:'ESPN matchup teams or venue do not match the requested home/away teams.',details:{requested:{home,away},matched:{home:matchup.homeName,away:matchup.awayName},venueSource:matchup.venueSource||null}};
 return mapEspnMatchupToPrediction(sport,matchup);
}

function versionInfo() {
 return { version: ENGINE_VERSION, buildId: BUILD_ID, buildDate: BUILD_DATE };
}
const num=(v)=>v==null||v===''?null:(Number.isFinite(Number(v))?Number(v):null);

// Validation is deliberately server-controlled. A request-body flag is not proof
// of independent, out-of-sample validation, so this engine cannot award A/B grades.
function evaluate(b,prediction){
 const modelProbability=num(b.modelProbability), marketProbability=num(b.marketProbability);
 const mp=modelProbability!=null&&modelProbability>1&&modelProbability<=100?modelProbability/100:modelProbability;
 const kp=marketProbability!=null&&marketProbability>1&&marketProbability<=100?marketProbability/100:marketProbability;
 const edge=mp==null||kp==null?null:(mp-kp)*100;
 const ev=mp==null||kp==null||kp<=0?null:(mp/kp-1)*100;
 const dataQuality=String(b.dataQuality||'unverified').toLowerCase();
 const modelValidated=false;
 const sampleSize=Math.max(0,Number(b.sampleSize)||0);
 const matchupScore=clamp(num(b.matchupScore)??50,0,100);
 const marketQuality=clamp(num(b.marketQuality)??0,0,100);
 const dataScore=dataQuality==='verified'?100:dataQuality==='partial'?50:0;
 const smart=String(b.smartMoney||'NEUTRAL').toUpperCase();
 const smartScore=smart==='CONFIRMS'?100:smart==='CONFLICTS'?0:50;
 const modelScore=0;
 const edgeScore=edge==null?0:clamp(50+edge*5,0,100);
 const score=Math.round(modelScore*.25+edgeScore*.25+matchupScore*.20+marketQuality*.15+dataScore*.10+smartScore*.05);
 const reason=[];
 if(!prediction?.available) reason.push('No available model output.');
 if(mp==null||kp==null) reason.push('Model and market probabilities are both required.');
 reason.push('Model has not been independently validated out of sample.');
 if(dataQuality!=='verified') reason.push('Input data is not verified by a configured provider.');
 if(sampleSize<20) reason.push('Fewer than 20 relevant observations are available.');
 if(edge==null||edge<=0) reason.push('No positive probability edge.');
 let grade='REVIEW';
 if(edge!=null&&edge<=0) grade='NO BET';
 return {grade,score,modelProbability:mp,marketProbability:kp,edgePp:edge==null?null:Number(edge.toFixed(2)),expectedValuePct:ev==null?null:Number(ev.toFixed(2)),smartMoney:smart,components:{model:modelScore,edge:Math.round(edgeScore),matchup:Math.round(matchupScore),market:Math.round(marketQuality),data:dataScore,smartMoney:smartScore},reasons:reason,weights:{model:25,edge:25,matchup:20,marketQuality:15,dataQuality:10,smartMoney:5},warning:'Baseline projections are not validated betting probabilities. A/B grades remain disabled until independent out-of-sample validation is implemented.'};
}

async function buildCollegePrediction(type,b){
 const sport=type==='cbb-game'?'cbb':'cfb';
 const homeName=String(b.homeTeam||b.home||'').trim();
 const awayName=String(b.awayTeam||b.away||'').trim();
 if(!homeName||!awayName) return { error:'homeTeam and awayTeam are required for an automatic college matchup projection.' };
 const seasonData=await getCollegeSeason(sport,{season:b.season,classification:b.classification});
 const home=findTeamMetrics(seasonData,homeName);
 const away=findTeamMetrics(seasonData,awayName);
 if(!home||!away) return { error:'One or both teams could not be matched to the provider season data.',details:{homeFound:Boolean(home),awayFound:Boolean(away),season:seasonData.season,provider:seasonData.provider,fetchedAt:seasonData.fetchedAt} };
 const modelInput={
  homeRating:home.rating,awayRating:away.rating,
  homeAdvantage:num(b.homeAdvantage),restDiff:num(b.restDiff),formDiff:num(b.formDiff),
  scheduleStrengthDiff:num(b.scheduleStrengthDiff),quarterbackRatingDiff:num(b.quarterbackRatingDiff)
 };
 if(sport==='cbb'&&num(home.netRating)!=null&&num(away.netRating)!=null){
  modelInput.efficiencyDiff=clamp(Number(home.netRating)-Number(away.netRating),-80,80);
 }
 const prediction=sport==='cbb'?predictCbbGame(modelInput):predictCfbGame(modelInput);
 const selection=String(b.selection||'home').toLowerCase();
 const modelProbability=selection==='away'?prediction.awayWinProbability:prediction.homeWinProbability;
 return {
  prediction,modelProbability,selection:selection==='away'?'away':'home',
  dataQuality:'verified',sampleSize:Math.min(Number(home.games)||0,Number(away.games)||0),
  dataContext:{sport,season:seasonData.season,provider:seasonData.provider,sourceUrl:seasonData.sourceUrl,fetchedAt:seasonData.fetchedAt,latestCompletedGameAt:seasonData.latestCompletedGameAt,home:{team:home.team,rating:home.rating,ratingSource:home.ratingSource||'season_results_elo',wins:home.wins,losses:home.losses,games:home.games,winPct:home.winPct,avgMargin:home.avgMargin,avgPointsFor:home.avgPointsFor,avgPointsAgainst:home.avgPointsAgainst,netRating:home.netRating??null},away:{team:away.team,rating:away.rating,ratingSource:away.ratingSource||'season_results_elo',wins:away.wins,losses:away.losses,games:away.games,winPct:away.winPct,avgMargin:away.avgMargin,avgPointsFor:away.avgPointsFor,avgPointsAgainst:away.avgPointsAgainst,netRating:away.netRating??null},coverageWarning:seasonData.coverageWarning||null}
 };
}

module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='GET') return res.status(200).json({ok:true,...versionInfo(),engine:'eliteodds-five-sport-baseline-v2',supportedSports:['nba','nfl','nhl','cbb','cfb'],automaticDataMatchups:['nba','nfl','nhl','cbb','cfb'],providerBackedMatchups:['cbb','cfb'],unofficialEspnFormMatchups:['nba','nfl','nhl'],manualFeatureModels:[],markets:['moneyline','spread','total','player_prop'],grades:['A / ELITE','B / GOOD','REVIEW','NO BET'],note:'Five transparent baseline models are available. CBB/CFB use college data adapters; NBA/NFL/NHL use ESPN public schedule-derived form data when venue and teams match. ESPN is unofficial and classified partial. Baselines are not trained or independently validated. A/B grades remain disabled; caller-supplied validation flags are ignored.'});
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST or GET only.'});
 const b=normalizeRequestBody(req); let prediction=null; let dataContext=null; let evaluationInput={...b,modelValidated:false};
 try{
  const type=String(b.type||'').toLowerCase();
  if (!type) return res.status(400).json({ok:false,...versionInfo(),error:'Missing prediction type. Send type as a top-level JSON field.',receivedBodyKeys:Object.keys(b),contentType:req.headers&&req.headers['content-type']||null});
  if(type==='cbb-game'||type==='cfb-game'){
   const built=await buildCollegePrediction(type,b);
   if(built.error)return res.status(422).json({ok:false,error:built.error,details:built.details||null});
   prediction=built.prediction;dataContext=built.dataContext;
   let marketContext=null;
   try { marketContext=await findMatchOdds(type==='cbb-game'?'cbb':'cfb', b.homeTeam||b.home, b.awayTeam||b.away, {commenceTime:b.commenceTime||b.eventTime||null}); }
   catch (oddsError) { marketContext={available:false,reason:oddsError.message}; }
   const selectedMarketProbability=marketContext&&marketContext.available
     ? (String(b.selection||'home').toLowerCase()==='away' ? 1-marketContext.homeProbability : marketContext.homeProbability)
     : null;
   evaluationInput={...b,marketProbability:selectedMarketProbability,modelProbability:built.modelProbability,dataQuality:built.dataQuality,sampleSize:built.sampleSize,modelValidated:false};
   dataContext={...dataContext,market:marketContext};
  } else if(type==='prop'&&Array.isArray(b.samples)) prediction=predictProp(b);
  else if(['nba-game','nfl-game','nhl-game'].includes(type)) {
   const sport=type.slice(0,3);
   if(num(b.homeRating)!=null&&num(b.awayRating)!=null) prediction=sport==='nba'?predictNbaGame(b):sport==='nfl'?predictNflGame(b):predictNhlGame(b);
   else {
    const built=await buildEspnPrediction(sport,b);
    if(built.error)return res.status(422).json({ok:false,...versionInfo(),error:built.error,details:built.details||null});
    prediction=built.prediction;dataContext=built.dataContext;
    evaluationInput={...b,dataQuality:built.dataQuality,sampleSize:built.sampleSize,modelValidated:false};
   }
  }
  else if(type==='game')prediction=predictGame(b);
  else if(['nba-prop','nfl-prop','nhl-prop'].includes(type))prediction=predictSportProp(type.slice(0,3),b);
  if (!prediction && !['cbb-game','cfb-game','prop','nba-game','nfl-game','nhl-game','game','nba-prop','nfl-prop','nhl-prop'].includes(type)) {
   return res.status(400).json({ok:false,...versionInfo(),error:'Unsupported prediction type.',receivedType:type});
  }
  // Derive the selected side probability from the actual model output. Never
  // trust a caller-supplied modelProbability when a model prediction exists.
  const selection=String(b.selection||'home').toLowerCase();
  if (prediction && prediction.available) {
   evaluationInput.modelProbability=module.exports.deriveModelProbability(prediction,selection);
   evaluationInput.sampleSize=Number(evaluationInput.sampleSize ?? prediction.sampleSize ?? b.sampleSize ?? 0);
   evaluationInput.dataQuality=evaluationInput.dataQuality || b.dataQuality || 'unverified';
  }
  // Attempt exact sportsbook event matching for every supported sport when
  // the caller supplied both team names; missing markets remain null.
  if (!dataContext?.market && b.homeTeam && b.awayTeam) {
   const sportKey=String(b.sport||type.split('-')[0]||'').toLowerCase();
   if (['nba','nfl','nhl','cbb','cfb'].includes(sportKey)) {
    try {
     const market=await findMatchOdds(sportKey,b.homeTeam,b.awayTeam,{commenceTime:b.commenceTime||b.eventTime||null});
     dataContext={...(dataContext||{}),market};
     if (market?.available) {
      evaluationInput.marketProbability=selection==='away'?1-market.homeProbability:market.homeProbability;
      evaluationInput.marketQuality=100;
     }
    } catch (e) {
     dataContext={...(dataContext||{}),market:{available:false,reason:e.message}};
    }
   }
  }
  const result=evaluate(evaluationInput,prediction);
  const selected=result.modelProbability;
  const marketAgeMinutes=dataContext?.market?.available&&dataContext.market.latestBookUpdate
    ? Math.max(0,(Date.now()-new Date(dataContext.market.latestBookUpdate).getTime())/60000) : null;
  const signal=selected==null?null:assessSignal({modelProbability:selected,marketProbability:result.marketProbability,spread:b.spread,liquidity:b.liquidity,dataAgeMinutes:marketAgeMinutes,dataQuality:evaluationInput.dataQuality});
  let saved=null;
  if(b.save===true&&prediction&&prediction.available&&process.env.DATABASE_URL){
   const user=await getUser(req); if(!user)return res.status(401).json({ok:false,error:'Sign in required to save a prediction.'});
   saved=await savePrediction({sport:b.sport||String(b.type||'').split('-')[0]||'unknown',model:prediction.model,marketType:b.marketType||type,eventId:b.eventId,subject:b.subject||b.playerName||[b.homeTeam||b.home,b.awayTeam||b.away].filter(Boolean).join(' vs '),selection:b.selection||'home',input:b,prediction,modelProbability:selected,marketProbability:result.marketProbability,projection:prediction.projection,line:prediction.line,confidence:prediction.confidence,dataQuality:evaluationInput.dataQuality||'unverified',grade:result.grade});
  }
  return res.status(200).json({ok:true,...versionInfo(),generatedAt:new Date().toISOString(),prediction,evaluation:result,signal,dataContext,audit:{sport:b.sport||type.split('-')[0],selection:b.selection||'home',marketType:b.marketType||type,operatorSource:b.ratingSource||b.sourceUrl||null,inputs:{homeTeam:b.homeTeam||b.home||null,awayTeam:b.awayTeam||b.away||null,homeRating:b.homeRating??null,awayRating:b.awayRating??null,homeAdvantage:b.homeAdvantage??null,restDiff:b.restDiff??null,formDiff:b.formDiff??null,paceDiff:b.paceDiff??null,injuryRatingDiff:b.injuryRatingDiff??null,specialTeamsDiff:b.specialTeamsDiff??null,quarterbackRatingDiff:b.quarterbackRatingDiff??null,goalieRatingDiff:b.goalieRatingDiff??null,efficiencyDiff:b.efficiencyDiff??null,scheduleStrengthDiff:b.scheduleStrengthDiff??null,line:b.line??null,seasonAverage:b.seasonAverage??null,samples:b.samples??null},dataQuality:evaluationInput.dataQuality||'unverified',sampleSize:evaluationInput.sampleSize||0},dataFreshness:{statisticsFetchedAt:dataContext?.fetchedAt||dataContext?.home?.fetchedAt||null,oddsFetchedAt:dataContext?.market?.fetchedAt||null,oddsLastBookUpdate:dataContext?.market?.latestBookUpdate||null,generatedAt:new Date().toISOString()},persistence:saved?'saved':'not_saved',predictionId:saved&&saved.id});
 }catch(e){
  const status=e.status===503?503:e.status===429?429:502;
  return res.status(status).json({ok:false,...versionInfo(),error:status===503?e.message:'Prediction engine could not retrieve or evaluate the requested data.',sport:b.sport||null,checkedAt:new Date().toISOString()});
 }
};
module.exports.normalizeRequestBody=normalizeRequestBody;
module.exports.evaluate=evaluate;
module.exports.deriveModelProbability=(prediction,selection='home')=>{
 const side=String(selection||'home').toLowerCase();
 if(prediction&&Number.isFinite(Number(prediction.homeWinProbability)))return side==='away'?Number(prediction.awayWinProbability):Number(prediction.homeWinProbability);
 if(prediction&&Number.isFinite(Number(prediction.overProbability)))return ['under','u'].includes(side)?Number(prediction.underProbability):Number(prediction.overProbability);
 return null;
};
module.exports.buildCollegePrediction=buildCollegePrediction;
module.exports.mapEspnMatchupToPrediction=mapEspnMatchupToPrediction;
module.exports.buildEspnPrediction=buildEspnPrediction;
