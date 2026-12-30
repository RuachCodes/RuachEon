'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const handler=require('../api/reviews.js');
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', reference='rch-'+'a'.repeat(32);
const body={kind:'person',name:'John Smith',rating:4.5,comment:'Great website design.',consent:true};
process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_SECRET_KEY='sb_secret_mock';
async function call(method,query={},data){const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(b){this.body=b;return this;}};await handler({method,query,body:data},res);return res;}
test('review endpoints validate and restrict payloads, receipt pairs, public fields and duplicate handling',async()=>{
 const original=global.fetch;let calls=[],result={result:'submitted'};
 global.fetch=async(url,opts)=>{
  const rpc=new URL(url).pathname.split('/').pop(),args=JSON.parse(opts.body);calls.push({rpc,args});assert.equal(opts.headers.apikey,'sb_secret_mock');
  let d;
  if(rpc==='ruach_public_reviews_v3')d=[{display_name:'John',service:'Website design',rating:4.5,comment:'Great.',payment_evidence:'recorded',submission_source:'admin',avatar_id:7,invoice_id:id,amount:3000,receipt_id:'private',email:'private'}];
  else if(rpc==='ruach_review_eligibility')d=args.p_reference===reference&&args.p_invoice===id?{submitted:false,service:'Website design',private:'ignore'}:null;
  else if(rpc==='ruach_review_submit_v2')d=result;else throw Error(rpc);
  return {ok:true,json:async()=>d};
 };
 try{
  let r=await call('GET',{limit:'3'});assert.deepEqual(r.body,[{display_name:'John',service:'Website design',rating:4.5,comment:'Great.',payment_evidence:'recorded',submission_source:'admin',avatar_id:7}]);assert.equal(calls.at(-1).args.p_limit,3);assert.equal(r.headers['Cache-Control'],'no-store');
  r=await call('GET',{action:'eligibility',id,reference});assert.deepEqual(r.body,{submitted:false,service:'Website design'});
  assert.equal((await call('GET',{action:'eligibility',id,reference:'rch-'+'b'.repeat(32)})).code,404);
  assert.equal((await call('POST',{action:'submit',id:'invalid',reference},body)).code,404);
  for(const invalid of [{...body,avatar:0},{...body,avatar:13},{...body,avatar:'5'},{...body,avatar:2.5},{...body,rating:3.6},{...body,rating:0},{...body,rating:5.1},{...body,consent:false},{...body,comment:'x'},{...body,name:'john@example.com'},{...body,comment:'x'.repeat(601)}]){
   const before=calls.length;assert.equal((await call('POST',{action:'submit',id,reference},invalid)).code,400);assert.equal(calls.length,before);
  }
  r=await call('POST',{action:'submit',id,reference},{...body,service:'fake',status:'approved',amount:9,flag_reason:''});assert.equal(r.code,201);assert.deepEqual(calls.at(-1).args,{p_invoice:id,p_reference:reference,p_kind:'person',p_name:'John',p_rating:4.5,p_comment:body.comment,p_avatar:null});
  r=await call('POST',{action:'submit',id,reference},{...body,kind:'company',name:'Example Ltd',rating:2.5,avatar:12});assert.equal(r.code,201);assert.equal(calls.at(-1).args.p_name,'Example Ltd');assert.equal(calls.at(-1).args.p_avatar,12);
  result={result:'duplicate'};assert.equal((await call('POST',{action:'submit',id,reference},body)).code,409);
  result={result:'ineligible'};assert.equal((await call('POST',{action:'submit',id,reference},body)).code,404);
  assert.equal((await call('GET',{action:'submit',id,reference})).code,405);
 }finally{global.fetch=original;}
});
test('review UI and SQL include eligibility, moderation, minimum rating, and privacy boundaries',()=>{
 const s=fs.readFileSync('supabase/phase10-verified-reviews.sql','utf8');
 for(const fragment of ["invoice_id uuid not null unique","mode='live'","status <> 'approved' or (rating >= 3.5 and flag_reason = '')","grant update(status) on public.ruach_reviews to authenticated","grant execute on function public.ruach_review_submit(uuid,text,text,text,numeric,text) to service_role","where r.status='approved' and r.rating>=3.5","on conflict(invoice_id) do nothing","auth.uid()"])assert.ok(s.includes(fragment),fragment);
 const receipt=fs.readFileSync('payment-success.html','utf8');assert.match(receipt,/Download PDF receipt<\/button><button id="drop-review"[^>]*hidden>Drop a Review/);
 assert.match(fs.readFileSync('ruacheon-cms/review-submit.js','utf8'),/receipt\.mode!=='live'/);
 assert.match(fs.readFileSync('ruacheon-cms/reviews-public.js','utf8'),/textContent=text/);
 assert.match(fs.readFileSync('MisterHODLake/index.html','utf8'),/id="tab-reviews"/);
 for(const page of ['index.html','testimonial.html'])assert.match(fs.readFileSync(page,'utf8'),/Discover selected feedback from real clients/);
});
