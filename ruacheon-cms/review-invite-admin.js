(() => {
 'use strict';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
 const request=(rpc,body)=>window.RuachAdmin.request('/rest/v1/rpc/'+rpc,{method:'POST',body});
 const responseText=r=>r?.result==='duplicate'?'A review already exists for this invoice. Manage it under Reviews.':r?.result==='ineligible'?'Save an issued invoice with a genuine recorded payment first. Test payments do not qualify.':'Check the review details and try again.';
 function mount(root,id,client){
  const panel=el('div',undefined,'vr-admin-card panel');panel.append(el('h3','Customer review'),el('p','Generate a private review-only link for a paying client, or record feedback they have already given you with their permission. One review per invoice across all submission methods.'));
  const status=el('p','','cms-status');status.setAttribute('role','status');
  const url=el('input');url.type='url';url.readOnly=true;url.hidden=true;url.setAttribute('aria-label','Private review invitation link');
  const controls=el('div',undefined,'vr-admin-actions');let busy=false;
  const generate=btn('Generate review link',async()=>{
   if(busy||!confirm('Confirm that this client actually made a real payment (not a test payment). Share the invitation privately.'))return;
   busy=true;generate.disabled=true;status.textContent='Generating review link…';
   try{const r=await request('ruach_review_admin_invite',{p_invoice:id,p_confirm:true});if(r.result!=='ready'){status.textContent=responseText(r);return;}
    url.value=location.origin+'/review.html#'+r.token;url.hidden=false;copy.hidden=false;open.hidden=false;status.textContent='Review link ready. Share only with this customer.';
   }catch{status.textContent='Unable to generate link. Check the saved invoice and phase 11 migration.';}finally{busy=false;generate.disabled=false;}
  },'primary');
  const copy=btn('Copy link',async()=>{url.focus();url.select();try{await navigator.clipboard.writeText(url.value);status.textContent='Review link copied.';}catch{status.textContent='Link selected. Copy it manually.';}});copy.hidden=true;
  const open=btn('Open review page',()=>window.open(url.value,'_blank','noopener'));open.hidden=true;
  const record=btn('Record customer feedback',()=>{editor.hidden=!editor.hidden;});controls.append(generate,copy,open,record);
  const editor=el('div',undefined,'vr-admin-card');editor.hidden=true;
  function field(label,control){const l=el('label',label);l.append(control);editor.append(l);return control;}
  const kind=field('Display as',el('select'));kind.append(new Option('First name only','person'),new Option('Company name','company'));
  const name=field('Customer display name',el('input'));name.maxLength=80;name.value=(client||'').trim().split(/\s+/)[0]||'';kind.onchange=()=>name.value=kind.value==='company'?(client||''):(client||'').trim().split(/\s+/)[0]||'';
  const rating=field('Customer’s actual rating',el('select'));rating.append(new Option('Select rating',''));for(let i=5;i>=1;i-=.5)rating.append(new Option(String(i),String(i)));
  const comment=field('Customer’s exact feedback',el('textarea'));comment.maxLength=600;comment.rows=4;
  const consent=el('input');consent.type='checkbox';const label=el('label',undefined,'pay-check');label.append(consent,document.createTextNode(' I confirm this is the customer’s genuine feedback and rating, they granted permission to publish it, and a real payment was received.'));editor.append(label);
  const save=btn('Submit for approval',async()=>{
   if(busy)return;const n=name.value.trim(),c=comment.value.trim(),r=Number(rating.value);
   if(!consent.checked||!n||c.length<3||!rating.value){status.textContent='Enter the original feedback, rating, name and confirm permission.';return;}
   busy=true;save.disabled=true;status.textContent='Saving review…';
   try{const result=await request('ruach_review_admin_record',{p_invoice:id,p_kind:kind.value,p_name:n,p_rating:r,p_comment:c,p_confirm:true});
    if(result.result==='submitted'){status.textContent='Feedback recorded for moderation. Review it in Reviews.';editor.hidden=true;url.hidden=copy.hidden=open.hidden=true;return;}
    status.textContent=responseText(result);
   }catch{status.textContent='Unable to record feedback. Check phase 11 and the saved invoice.';}finally{busy=false;save.disabled=false;}
  },'primary');editor.append(save);panel.append(controls,url,editor,status);root.append(panel);
 }
 window.RuachReviewInviteAdmin={mount};
})();
