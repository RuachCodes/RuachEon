'use strict';
const {uuid,ref}=require('../server/invoice-payments.cjs');
async function rpc(name,body){
 const base=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||'').trim().replace(/\/$/,'');
 const key=(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base)||!key||key.startsWith('sb_publishable_'))throw Error('Configuration');
 const headers={apikey:key,'Content-Type':'application/json'};if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(8500),redirect:'error'});
 if(!r.ok)throw Error('Review request failed');return r.json();
}
function validate(b){
 if(!b||typeof b!=='object'||!['person','company'].includes(b.kind)||typeof b.name!=='string'||typeof b.comment!=='string'||typeof b.rating!=='number'||!Number.isFinite(b.rating)||b.rating<1||b.rating>5||!Number.isInteger(b.rating*2))return null;
 if(b.avatar!=null&&(!Number.isInteger(b.avatar)||b.avatar<1||b.avatar>12))return null;
 let name=b.name.trim();if(b.kind==='person')name=name.split(/\s+/u)[0];
 const comment=b.comment.trim();
 if(!name||name.length>80||comment.length<3||comment.length>600||/[\x00-\x1f\x7f]/.test(name)|| (b.kind==='person'&&!/^\p{L}[\p{L}\p{M}'’-]*$/u.test(name)))return null;
 return {p_kind:b.kind,p_name:name,p_rating:b.rating,p_comment:comment,p_avatar:b.avatar??null};
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
 const fail=(n,error)=>res.status(n).json({error});
 try{
  const action=req.query?.action;
  if(req.method==='GET'&&action===undefined){
   const limit=req.query?.limit==='3'?3:100;
   const rows=await rpc('ruach_public_reviews_v3',{p_limit:limit});
   return res.status(200).json(rows.map(({display_name,service,rating,comment,payment_evidence,submission_source,avatar_id})=>({display_name,service,rating,comment,payment_evidence,submission_source,avatar_id})));
  }
  if(['invite-info','invite-submit'].includes(action)){
   if(req.method!=='POST')return fail(405,'Method not allowed.');
   let body=req.body;
   if(typeof body==='string'||Buffer.isBuffer(body)){if(Buffer.byteLength(body)>4096)return fail(413,'Review too long.');try{body=JSON.parse(body);}catch{return fail(400,'Invalid review.');}}
   if(!body||JSON.stringify(body).length>4096||typeof body.token!=='string'||!uuid.test(body.token))return fail(404,'Review invitation unavailable.');
   if(action==='invite-info'){
    const data=await rpc('ruach_review_invite_info',{p_token:body.token});
    return data?res.status(200).json({submitted:data.submitted===true,service:data.service}):fail(404,'Review invitation unavailable.');
   }
   const fields=validate(body);if(!fields||body.consent!==true)return fail(400,'Enter a name, rating, short review and confirm the publication notice.');
   const result=await rpc('ruach_review_invite_submit_v2',{p_token:body.token,...fields});
   if(result.result==='ineligible')return fail(404,'Review invitation unavailable.');
   if(result.result==='duplicate')return fail(409,'A review has already been submitted for this invoice.');
   if(result.result!=='submitted')return fail(400,'Check your review details.');
   return res.status(201).json({submitted:true});
  }
  if(!['eligibility','submit'].includes(action))return fail(404,'Not found.');
  if((action==='eligibility'&&req.method!=='GET')||(action==='submit'&&req.method!=='POST'))return fail(405,'Method not allowed.');
  const id=req.query?.id,reference=req.query?.reference;
  if(typeof id!=='string'||!uuid.test(id)||typeof reference!=='string'||!ref.test(reference))return fail(404,'Review unavailable.');
  const args={p_invoice:id,p_reference:reference};
  if(action==='eligibility'){
   const result=await rpc('ruach_review_eligibility',args);
   return result?res.status(200).json({submitted:result.submitted===true,service:result.service}):fail(404,'Only verified live invoice payments are eligible.');
  }
  let body=req.body;
  if(typeof body==='string'||Buffer.isBuffer(body)){if(Buffer.byteLength(body)>4096)return fail(413,'Review too long.');try{body=JSON.parse(body);}catch{return fail(400,'Invalid review.');}}
  if(!body||JSON.stringify(body).length>4096)return fail(400,'Invalid review.');
  const fields=validate(body);if(!fields||body.consent!==true)return fail(400,'Enter a name, rating, short review and confirm the publication notice.');
  const result=await rpc('ruach_review_submit_v2',{...args,...fields});
  if(result.result==='ineligible')return fail(404,'Only verified live invoice payments are eligible.');
  if(result.result==='duplicate')return fail(409,'A review has already been submitted for this invoice.');
  if(result.result!=='submitted')return fail(400,'Check your review details.');
  return res.status(201).json({submitted:true});
 }catch{return fail(503,'Reviews are temporarily unavailable. Please try again.');}
};
