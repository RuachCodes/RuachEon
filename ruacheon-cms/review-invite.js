(() => {
 'use strict';
 const el=id=>document.getElementById(id),form=el('review-form'),token=location.hash.slice(1),note=t=>el('review-message').textContent=t;
 const avatar=window.RuachReviewAvatars.mount(el("review-avatar-picker"));
 let busy=false;
 async function request(action,body={}){
  const r=await fetch('/api/reviews?action='+action,{method:'POST',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,...body})});const data=await r.json();
  if(!r.ok){const e=Error(data.error||'Review unavailable.');e.status=r.status;throw e;}return data;
 }
 function done(){form.hidden=true;note('Thank you! Feedback has already been received for this invoice.');}
 el('review-kind').onchange=()=>{el('review-name-label').textContent=el('review-kind').value==='company'?'Company name':'First name';el('review-name').value='';};
 el('review-rating').onchange=()=>{el('review-rating-fill').style.width=Number(el('review-rating').value)/5*100+'%';};
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;el('review-send').disabled=true;note('Submitting…');
  try{await request('invite-submit',{kind:el('review-kind').value,name:el('review-name').value,rating:Number(el('review-rating').value),comment:el('review-comment').value,avatar:avatar(),consent:el('review-consent').checked});done();}
  catch(e){if(e.status===409)done();else note(e.message);}finally{busy=false;el('review-send').disabled=false;}
 };
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)){note('Ask Ruacheon for your private review invitation.');return;}
 request('invite-info').then(data=>{if(data.submitted){done();return;}el('review-service').textContent=data.service;note('');form.hidden=false;}).catch(e=>note(e.message));
})();
