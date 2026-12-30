'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const handler=require('../api/reviews.js');
process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_SECRET_KEY='sb_secret_mock';
const token='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const body={token,kind:'person',name:'John Smith',rating:4.5,comment:'Great website.',consent:true};
async function call(method,action,data){const res={setHeader(){},status(c){this.code=c;return this;},json(b){this.body=b;return this;}};await handler({method,query:{action},body:data},res);return res;}
test('invitation token requests are POST-only, validate claims, preserve privacy and reject duplicates',async()=>{
 const old=global.fetch;let rpc,args,count=0,result='submitted';
 global.fetch=async(url,opts)=>{count++;rpc=new URL(url).pathname.split('/').pop();args=JSON.parse(opts.body);return {ok:true,json:async()=>rpc==='ruach_review_invite_info'?{submitted:false,service:'Website',invoice_id:'private',amount:5000}: {result}};};
 try{
  assert.equal((await call('GET','invite-info',{token})).code,405);
  assert.equal((await call('POST','invite-info',{token:'bad'})).code,404);assert.equal(count,0);
  let res=await call('POST','invite-info',{token});assert.deepEqual(res.body,{submitted:false,service:'Website'});assert.equal(rpc,'ruach_review_invite_info');assert.deepEqual(args,{p_token:token});
  assert.equal((await call('POST','invite-submit',{...body,consent:false})).code,400);
  res=await call('POST','invite-submit',{...body,avatar:5,source:'admin',status:'approved',invoice_id:'other',payment_evidence:'verified'});assert.equal(res.code,201);assert.equal(rpc,'ruach_review_invite_submit_v2');assert.deepEqual(args,{p_token:token,p_kind:'person',p_name:'John',p_rating:4.5,p_comment:'Great website.',p_avatar:5});
  result='duplicate';assert.equal((await call('POST','invite-submit',body)).code,409);
  result='ineligible';assert.equal((await call('POST','invite-submit',body)).code,404);
 }finally{global.fetch=old;}
});
test('migration separates verified from recorded evidence, locks unique invoice, and enforces admin consent',()=>{
 const sql=fs.readFileSync('supabase/phase11-review-invitations.sql','utf8');
 for(const frag of ["mode='live' and status='verified'","coalesce(p->>'verified','false')='false'","on conflict(invoice_id) do nothing","p_confirm is distinct from true","user_id=auth.uid()","p_comment,'admin'","p_comment,'customer'","status='approved' and r.rating>=3.5","revoke all on public.ruach_review_invites from public,anon,authenticated,service_role"])assert.ok(sql.includes(frag),frag);
 const page=fs.readFileSync('review.html','utf8');assert.match(page,/noindex,nofollow/);assert.match(page,/no-referrer/);
 const js=fs.readFileSync('ruacheon-cms/review-invite.js','utf8');assert.match(js,/location.hash.slice/);assert.match(js,/method:'POST'/);
 const cards=fs.readFileSync('ruacheon-cms/reviews-public.js','utf8');assert.match(cards,/Payment recorded by business/);assert.match(cards,/Customer feedback recorded by Ruacheon/);
});
