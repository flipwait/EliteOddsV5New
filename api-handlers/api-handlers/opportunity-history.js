'use strict';
const { query } = require('../lib/db');
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({ok:false,error:'Use GET.'});}
  const id=Number(req.query&&req.query.id);
  if(!Number.isInteger(id)||id<=0)return res.status(400).json({ok:false,error:'Provide a valid opportunity id.'});
  try{
    const r=await query(`SELECT action,previous_status AS "previousStatus",new_status AS "newStatus",previous_grade AS "previousGrade",
      new_grade AS "newGrade",previous_price AS "previousPrice",new_price AS "newPrice",previous_model_probability AS "previousModelProbability",
      new_model_probability AS "newModelProbability",detail,created_at AS "createdAt" FROM opportunity_history WHERE opportunity_id=$1 ORDER BY created_at ASC`,[id]);
    return res.status(200).json({ok:true,count:r.rows.length,history:r.rows});
  }catch(e){return res.status(503).json({ok:false,error:'Opportunity history requires migration 003_analytics.sql.'});}
};
