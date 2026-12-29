(() => {
 'use strict';
 const grid=document.getElementById('pay-public-links'),status=document.getElementById('pay-public-status');
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const currencies=['NGN','USD','GBP','EUR','CAD','AUD','GHS','ZAR','KES','AED'];
 const valid=r=>r&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.id)&&currencies.includes(r.currency)&&(r.mode==='custom'&&r.amount_minor===null||r.mode==='fixed'&&Number.isSafeInteger(Number(r.amount_minor))&&Number(r.amount_minor)>0&&Number(r.amount_minor)<=100000000000);
 const money=(n,c)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:c,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)/100);
 const filters=[...document.querySelectorAll('[data-pay-filter]')];
 let rows=[],filter='all',ready=false,problem='',loading=false;
 function moveTheme(){const slot=document.getElementById('pay-theme-slot'),toggle=document.querySelector('.ruach-theme-toggle');if(slot&&toggle&&toggle.parentElement!==slot)slot.append(toggle);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',moveTheme);else moveTheme();
 window.addEventListener('load',moveTheme,{once:true});
 function makeCard(r){
  const card=el('article',undefined,'payment-card');const head=el('div',undefined,'payment-card-head');
  const box=el('span',undefined,'payment-card-icon');box.setAttribute('aria-hidden','true');box.append(el('span',undefined,'payment-mini-card'));
  const fixed=r.mode==='fixed';head.append(box,el('span',fixed?'Fixed amount':'Custom amount','payment-type-pill'));
  card.append(head,el('h3',r.title),el('p',r.description||'Complete your agreed project payment securely online.','payment-card-description'));
  const summary=el('div',undefined,'payment-amount-box'),label=el('div',undefined,'payment-amount-label');
  label.append(el('span',fixed?'Amount to pay':'Your agreed payment'),el('span',r.currency,'payment-currency'));
  summary.append(label,el('strong',fixed?money(r.amount_minor,r.currency):'Set your amount','payment-card-amount'),el('p',fixed?'Confirm this amount at checkout.':'Enter your agreed amount at checkout.','payment-amount-hint'));card.append(summary);
  const link=el('a',undefined,'payment-action');link.href='/api/payment?id='+encodeURIComponent(r.id);link.rel='noopener noreferrer';link.setAttribute('aria-label','Continue to secure payment for '+r.title);const arrow=el('span','↗');arrow.setAttribute('aria-hidden','true');link.append(el('strong','Continue to secure payment'),arrow);card.append(link);
  const footer=el('div',undefined,'payment-card-footer');footer.append(el('span','Secure hosted checkout'));card.append(footer);
  return card;
 }
 function render(){
  grid.replaceChildren();if(!ready)return;status.replaceChildren();status.dataset.kind='';
  for(const b of filters){const key=b.dataset.payFilter;const count=b.querySelector('[data-pay-count]');if(count){count.hidden=Boolean(problem);count.textContent=String(key==='all'?rows.length:rows.filter(r=>r.mode===key).length);}}
  if(problem){status.dataset.kind='error';status.append(el('span',problem));const retry=el('button','Try again');retry.type='button';retry.onclick=start;status.append(retry);return;}
  const list=rows.filter(r=>filter==='all'||r.mode===filter);
  if(!list.length){status.append(el('span',rows.length?'No payments in this category. Choose another option.':'No online payment options are available at the moment. Please contact Ruacheon for assistance.'));return;}
  for(const r of list)grid.append(makeCard(r));
 }
 filters.forEach(b=>b.onclick=()=>{filter=b.dataset.payFilter;filters.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render();});
 async function start(){
  if(loading)return;loading=true;ready=false;problem='';status.dataset.kind='';status.replaceChildren();
  const spin=el('span',undefined,'payment-spinner');spin.setAttribute('aria-hidden','true');status.append(spin,el('span','Loading payment options…'));
  try{const response=await fetch('/api/payment',{signal:AbortSignal.timeout(12000),cache:'no-store'});
   if(!response.ok)throw Error('Payment list unavailable');
   const data=await response.json();
   if(!Array.isArray(data))throw Error('Payment list unavailable');
   rows=data.filter(valid);
  }catch{rows=[];problem='We could not load payment options. Please try again or contact Ruacheon.';}
  finally{loading=false;ready=true;render();}
 }
 start();
})();
