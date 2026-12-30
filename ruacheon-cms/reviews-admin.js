(() => {
 'use strict';
 const root=document.getElementById('reviews-workspace');
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
 const req=(path,options)=>window.RuachAdmin.request(path,options);
 let epoch=0,busy=false,page=0,filter='pending',notice,list,prev,next;
 const size=20;
 const reason=r=>Number(r.rating)<3.5?'Below 3.5 stars — private feedback':r.flag_reason==='privacy'?'Possible private data or payment details — blocked':r.flag_reason==='abuse'?'Potential abusive language — blocked':'';
 async function load(){
  const ticket=++epoch;busy=true;notice.textContent='Loading reviews…';list.replaceChildren();prev.disabled=next.disabled=true;
  try{
   const rows=await req('/rest/v1/ruach_reviews?select=id,display_name,name_kind,service,rating,comment,status,flag_reason,payment_evidence,submission_source,avatar_id,created_at&order=created_at.desc,id.desc'+(filter==='private'?'&or=(rating.lt.3.5,flag_reason.in.(privacy,abuse))':filter==='all'?'':'&status=eq.'+filter)+'&offset='+(page*size)+'&limit='+(size+1));
   if(ticket!==epoch)return;
   if(!Array.isArray(rows))throw Error('Invalid response');
   notice.textContent=rows.length?'Page '+(page+1):'No reviews in this view.';
   prev.disabled=page===0;next.disabled=rows.length<=size;
   for(const r of rows.slice(0,size)){
    const card=el('article',undefined,'panel vr-admin-card'), top=el('div',undefined,'vr-admin-top');
    const identity=el('div',undefined,'vr-admin-identity');identity.append(window.RuachReviewAvatars.image(r.avatar_id,r.display_name+'|'+r.service+'|'+r.comment),el('h2',r.display_name+' · '+Number(r.rating).toFixed(1)+'/5'));top.append(identity,el('span',r.status,'vr-admin-status'));card.append(top,el('p',r.service),el('p',r.comment,'vr-admin-comment'),el('small',(r.payment_evidence==='verified'?'Verified payment':'Historically recorded payment')+' · '+(r.submission_source==='admin'?'Recorded by admin with customer consent':'Customer submitted')+' · '+new Date(r.created_at).toLocaleDateString()));
    const why=reason(r);if(why)card.append(el('p',why,'vr-warning'));
    const actions=el('div',undefined,'vr-admin-actions');
    if(!why&&r.status!=='approved')actions.append(button('Approve & publish',()=>{if(confirm('Confirm this review contains no hate, abuse, personal details or payment amounts, and the customer name and service are safe to publish. Publish it now?'))moderate(r,'approved');},'primary'));
    if(r.status!=='rejected')actions.append(button(r.status==='approved'?'Unpublish':'Keep private',()=>moderate(r,'rejected'),'danger'));
    if(r.status==='rejected')actions.append(button('Return to pending',()=>moderate(r,'pending')));
    card.append(actions);list.append(card);
   }
  }catch(e){if(ticket===epoch)notice.textContent='Unable to load reviews. Check that phase12-review-avatars.sql has been run.';}
  finally{if(ticket===epoch)busy=false;}
 }
 async function moderate(r,status){
  if(busy)return;busy=true;const ticket=epoch;notice.textContent='Saving moderation decision…';for(const b of list.querySelectorAll('button'))b.disabled=true;
  try{const rows=await req('/rest/v1/ruach_reviews?id=eq.'+encodeURIComponent(r.id)+'&status=eq.'+r.status,{method:'PATCH',body:{status},headers:{Prefer:'return=representation'}});
   if(ticket!==epoch)return;if(!Array.isArray(rows)||rows.length!==1)throw Error();await load();}
  catch{if(ticket===epoch){await load();notice.textContent='Unable to save the decision. Refresh and try again.';}}
  finally{if(ticket===epoch)busy=false;}
 }
 function open(){
  root.replaceChildren();page=0;filter='pending';const heading=el('div',undefined,'heading'),title=el('div');title.append(el('h1','Customer reviews'),el('p','Approve selected verified-payment testimonials. Ratings below 3.5 and flagged reviews stay private.'));heading.append(title,button('Refresh',()=>{if(!busy)load();}));root.append(heading);
  const toolbar=el('div',undefined,'toolbar panel'),select=el('select');select.setAttribute('aria-label','Review status');
  for(const [v,k] of [['pending','Pending approval'],['approved','Published'],['private','Low ratings / flagged'],['rejected','Kept private'],['all','All reviews']])select.append(new Option(k,v));
  select.onchange=()=>{filter=select.value;page=0;load();};toolbar.append(select);root.append(toolbar);
  notice=el('p','','cms-status');notice.setAttribute('role','status');list=el('div',undefined,'vr-admin-list');const nav=el('div',undefined,'vr-admin-actions');prev=button('Previous',()=>{if(!busy&&page>0){page--;load();}});next=button('Next',()=>{if(!busy){page++;load();}});nav.append(prev,next);root.append(notice,list,nav);load();
 }
 function close(){epoch++;busy=false;root.replaceChildren();}
 window.RuachReviews={open,close,canLeave:()=>!busy};
})();
