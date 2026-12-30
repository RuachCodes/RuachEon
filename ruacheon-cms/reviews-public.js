(() => {
 'use strict';
 const sections=document.querySelectorAll('[data-verified-reviews]');
 if(!sections.length)return;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 function card(r){
  const a=el('article',undefined,'vr-card');
  const head=el('div',undefined,'vr-card-top'), stars=el('span',undefined,'vr-stars');stars.setAttribute('aria-label',r.rating+' out of 5 stars');
  const track=el('span','★★★★★','vr-star-track'), fill=el('span','★★★★★','vr-star-fill');fill.style.width=(Number(r.rating)/5*100)+'%';track.append(fill);track.setAttribute('aria-hidden','true');stars.append(track,el('span',Number(r.rating).toFixed(1),'vr-score'));
  head.append(stars,el('span',r.payment_evidence==='verified'?'✓ Verified payment':'Payment recorded by business','vr-verified'));a.append(head,el('p',r.comment,'vr-comment'));
  const footer=el('div',undefined,'vr-identity');footer.append(window.RuachReviewAvatars.image(r.avatar_id,r.display_name+'|'+r.service+'|'+r.comment));const identity=el('div');identity.append(el('h3',r.display_name),el('p',r.service,'vr-service'));footer.append(identity);a.append(footer);if(r.submission_source==='admin')a.append(el('small','Customer feedback recorded by Ruacheon','vr-service'));return a;
 }
 for(const section of sections){
  const grid=section.querySelector('.vr-grid'),status=section.querySelector('.vr-status');
  fetch('/api/reviews'+(section.dataset.verifiedReviews==='preview'?'?limit=3':''),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(rows=>{
   if(!Array.isArray(rows))throw Error();
   if(!rows.length){status.textContent='Approved customer testimonials will appear here.';return;}
   grid.replaceChildren(...rows.map(card));status.hidden=true;
  }).catch(()=>{status.textContent='Customer testimonials could not be loaded. Please check again later.';});
 }
})();
