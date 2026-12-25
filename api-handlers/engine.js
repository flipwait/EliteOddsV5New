'use strict';
const { query, savePrediction } = require('../lib/db');
const { getUser } = require('../lib/auth');
const { assessSignal } = require('../lib/intelligence');
const { predictProp, predictGame } = require('../lib/modelEngine');
const { predictNbaGame, predictNflGame, predictNhlGame, predictCbbGame, predictCfbGame, predictSportProp } = require('../lib/sportModels');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const num=(v)=>v==null||v===''?null:(Number.isFinite(Number(v))?Number(v):null);
function evaluate(b,prediction){
 const modelProbability=num(b.modelProbability), marketProbability=num(b.marketProbability);
 const mp=modelProbability!=null&&modelProbability>1&&modelProbability<=100?modelProbability/100:modelProbability;
 const kp=marketProbability!=null&&marketProbability>1&&marketProbability<=100?marketProbability/100:marketProbability;
 const edge=mp==null||kp==null?null:(mp-kp)*100;
 const ev=mp==null||kp==null||kp<=0?null:(mp/kp-1)*100;
 const dataQuality=String(b.dataQuality||'unverified').toLowerCase();
 const modelValidated=b.modelValidated===true;
 const sampleSize=Math.max(0,Number(b.sampleSize)||0);
 const matchupScore=clamp(num(b.matchupScore)??50,0,100);
 const marketQuality=clamp(num(b.marketQuality)??0,0,100);
 const dataScore=dataQuality==='verified'?100:dataQuality==='partial'?50:0;
 const smart=String(b.smartMoney||'NEUTRAL').toUpperCase();
 const smartScore=smart==='CONFIRMS'?100:smart==='CONFLICTS'?0:50;
 const modelScore=modelValidated?clamp(num(b.modelScore)??75,0,100):0;
 const edgeScore=edge==null?0:clamp(50+edge*5,0,100);
 // Proposed transparent weights: model 25, edge 25, matchup 20, market 15, data 10, Smart Money 5.
 const score=Math.round(modelScore*.25+edgeScore*.25+matchupScore*.20+marketQuality*.15+dataScore*.10+smartScore*.05);
 let grade='REVIEW',reason=[];
 if(!prediction?.available && !modelValidated) reason.push('No available validated model output.');
 if(mp==null||kp==null) reason.push('Model and market probabilities are both required.');
 if(!modelValidated) reason.push('Model has not been independently validated out of sample.');
 if(dataQuality!=='verified') reason.push('Input data is not marked verified.');
 if(sampleSize<20) reason.push('Fewer than 20 relevant observations supplied.');
 if(edge==null||edge<=0) reason.push('No positive probability edge.');
 if(reason.length===0){
  if(score>=85&&edge>=3)grade='A / ELITE';
  else if(score>=75&&edge>=1.5)grade='B / GOOD';
  else grade='NO BET';
 } else if(edge!=null&&edge<=0) grade='NO BET';
 return {grade,score,modelProbability:mp,marketProbability:kp,edgePp:edge==null?null:Number(edge.toFixed(2)),expectedValuePct:ev==null?null:Number(ev.toFixed(2)),smartMoney:smart,components:{model:modelScore,edge:Math.round(edgeScore),matchup:Math.round(matchupScore),market:Math.round(marketQuality),data:dataScore,smartMoney:smartScore},reasons:reason,weights:{model:25,edge:25,matchup:20,marketQuality:15,dataQuality:10,smartMoney:5},warning:'Proposed scoring framework; not calibrated probabilities or validated betting advice.'};
}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='GET') return res.status(200).json({ok:true,engine:'eliteodds-evaluation-v1',supportedSports:['nba','nfl','nhl','cbb','cfb'],grades:['A / ELITE','B / GOOD','REVIEW','NO BET'],note:'CBB/CFB and unsupported model types require supplied, validated model probabilities. Market prices alone never generate picks.'});
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST or GET only.'});
 const b=req.body||{}; let prediction=null;
 try{
  const type=String(b.type||'').toLowerCase();
  if(type==='prop'&&Array.isArray(b.samples)) prediction=predictProp(b);
  else if(type==='nba-game')prediction=predictNbaGame(b);
  else if(type==='nfl-game')prediction=predictNflGame(b);
  else if(type==='nhl-game')prediction=predictNhlGame(b);
  else if(type==='cbb-game')prediction=predictCbbGame(b);
  else if(type==='cfb-game')prediction=predictCfbGame(b);
  else if(type==='game')prediction=predictGame(b);
  else if(['nba-prop','nfl-prop','nhl-prop'].includes(type))prediction=predictSportProp(type.slice(0,3),b);
  const result=evaluate(b,prediction);
  const selected=result.modelProbability;
  const signal=selected==null?null:assessSignal({modelProbability:selected,marketProbability:result.marketProbability,spread:b.spread,liquidity:b.liquidity,dataAgeMinutes:b.dataAgeMinutes,dataQuality:b.dataQuality});
  let saved=null;
  if(b.save===true&&prediction&&prediction.available&&process.env.DATABASE_URL){
   const user=await getUser(req); if(!user)return res.status(401).json({ok:false,error:'Sign in required to save a prediction.'});
   saved=await savePrediction({sport:b.sport||'unknown',model:prediction.model,marketType:b.marketType||type,eventId:b.eventId,subject:b.subject,selection:b.selection,input:b,prediction,modelProbability:selected,marketProbability:result.marketProbability,projection:prediction.projection,line:prediction.line,confidence:prediction.confidence,dataQuality:b.dataQuality||'unverified',grade:result.grade});
  }
  return res.status(200).json({ok:true,prediction,evaluation:result,signal,persistence:saved?'saved':'not_saved',predictionId:saved&&saved.id});
 }catch(e){return res.status(400).json({ok:false,error:'Evaluation failed. Check inputs and database configuration.'});}
};
