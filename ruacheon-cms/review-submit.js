(() => {
 'use strict';
 const el=id=>document.getElementById(id), dialog=el('review-dialog'), button=el('drop-review'), form=el('review-form');
 if(!dialog||!button||!form)return;
 const q=new URLSearchParams(location.search);
 const endpoint='/api/reviews?id='+encodeURIComponent(q.get('id')||'')+'&reference='+encodeURIComponent(q.get('receipt_ref')||'');
 const avatar=window.RuachReviewAvatars.mount(el("review-avatar-picker"));
 let busy=false;
 const note=msg=>{el('review-message').textContent=msg;};
 function submitted(){button.textContent='Review submitted';button.disabled=true;form.hidden=true;note('Thank you! Your feedback has been received for moderation.');}
 async function request(action,body){
  const r=await fetch(endpoint+'&action='+action,{cache:'no-store',referrerPolicy:'no-referrer',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await r.json();if(!r.ok){const e=Error(data.error||'Unable to submit review.');e.status=r.status;throw e;}return data;
 }
 window.RuachReview={enable(receipt){
  if(receipt.mode!=='live')return;
  button.hidden=false;
  el('review-service').textContent=receipt.details.project||receipt.details.items.map(x=>x.description).join(' · ')||'Project service';
  const first=(receipt.details.client||'').trim().split(/\s+/)[0];if(/^\p{L}[\p{L}\p{M}'’-]*$/u.test(first))el('review-name').value=first;
  request('eligibility').then(data=>{if(data.submitted)submitted();}).catch(()=>{});
 }};
 button.onclick=async()=>{
  if(busy)return;dialog.showModal();form.hidden=true;note('Checking eligibility…');busy=true;
  try{const data=await request('eligibility');if(data.submitted){submitted();return;}el('review-service').textContent=data.service;form.hidden=false;note('');}
  catch(e){note(e.message);}finally{busy=false;}
 };
 el('review-close').onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 el('review-kind').onchange=()=>{el('review-name-label').textContent=el('review-kind').value==='company'?'Company name':'First name';el('review-name').value='';};
 el('review-rating').onchange=()=>{const value=Number(el('review-rating').value);el('review-rating-fill').style.width=(value/5*100)+'%';};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;busy=true;el('review-send').disabled=true;note('Submitting…');
  try{await request('submit',{kind:el('review-kind').value,name:el('review-name').value,rating:Number(el('review-rating').value),comment:el('review-comment').value,avatar:avatar(),consent:el('review-consent').checked});submitted();}
  catch(e){if(e.status===409)submitted();else note(e.message);}
  finally{busy=false;el('review-send').disabled=false;}
 };
})();
