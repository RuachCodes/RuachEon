'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('preset picker starts automatic, permits all twelve avatars and preserves chosen ID',()=>{
 const node=()=>({children:[],attrs:{},classList:{add(){}},append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this.attrs[k]=v;}});
 const ctx={window:{},document:{createElement:node}};vm.runInNewContext(fs.readFileSync('ruacheon-cms/review-avatars.js','utf8'),ctx);
 const api=ctx.window.RuachReviewAvatars,root=node(),get=api.mount(root),buttons=root.children[0].children;
 assert.equal(buttons.length,13);assert.equal(get(),null);assert.equal(buttons[0].attrs['aria-pressed'],'true');
 buttons[12].onclick();assert.equal(get(),12);assert.equal(buttons[0].attrs['aria-pressed'],'false');assert.equal(buttons[12].attrs['aria-pressed'],'true');
 buttons[0].onclick();assert.equal(get(),null);
 assert.equal(api.image(7,'x').src,'/ruacheon-cms/avatars/avatar-7.png');assert.equal(api.image(null,'seed').src,api.image(null,'seed').src);
 assert.match(api.image('https://invalid','seed').src,/^\/ruacheon-cms\/avatars\/avatar-(?:[1-9]|1[0-2])\.png$/);
 for(let i=1;i<=12;i++)assert.equal(fs.readFileSync('ruacheon-cms/avatars/avatar-'+i+'.png').subarray(1,4).toString(),'PNG');
});
test('migration backfills stable defaults; selected avatars are applied only after successful new submission',()=>{
 const sql=fs.readFileSync('supabase/phase12-review-avatars.sql','utf8');
 for(const s of ['floor(random()*12)+1','check(avatar_id between 1 and 12)','public.ruach_review_submit(p_invoice,p_reference,p_kind,p_name,p_rating,p_comment)','public.ruach_review_invite_submit(p_token,p_kind,p_name,p_rating,p_comment)', "result->>'result'='submitted' and p_avatar is not null","r.status='approved' and r.rating>=3.5","r.flag_reason=''","public.ruach_review_payment_evidence(r.invoice_id) is not null"])assert.ok(sql.includes(s),s);
 assert.match(sql,/grant execute on function public.ruach_public_reviews_v3\(integer\) to service_role/);
 for(const page of ['index.html','testimonial.html']){const html=fs.readFileSync(page,'utf8');assert.match(html,/What Our Clients Say/);assert.doesNotMatch(html,/Only approved ratings|3\.5 stars or higher/);}
 const old=fs.readFileSync('testimonial.html','utf8');assert.equal((old.match(/src="\/ruacheon-cms\/avatars\/avatar-\d+\.png"/g)||[]).length,8);
 for(const p of ['payment-success.html','review.html']){const html=fs.readFileSync(p,'utf8');assert.match(html,/id="review-avatar-picker"/);assert.match(html,/review-avatars\.js/);}
});
