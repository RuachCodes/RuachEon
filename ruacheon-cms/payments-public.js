(() => {
 'use strict';
 const pay=window.RuachPay,api=window.RuachAPI,grid=document.getElementById('pay-public-links'),status=document.getElementById('pay-public-status');
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const filters=[...document.querySelectorAll('[data-pay-filter]')];
 let rows=[],filter='all',ready=false,problem='',loading=false;
 function moveTheme(){const slot=document.getElementById('pay-theme-slot'),toggle=document.querySelector('.ruach-theme-toggle');if(slot&&toggle&&toggle.parentElement!==slot)slot.append(toggle);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',moveTheme);else moveTheme();
 window.addEventListener('load',moveTheme,{once:true});
 function makeCard(r){
  const card=el('article',undefined,'payment-card');const head=el('div',undefined,'payment-card-head');
  const box=el('span',undefined,'payment-card-icon');box.setAttribute('aria-hidden','true');box.append(el('span',undefined,'payment-mini-card'));
  const fixed=r.mode==='fixed';head.append(box,el('span',fixed?'Fixed amount':'Custom amount','payment-type-pill'));
  card.append(head,el('h3',r.title),el('p',r.description||'Complete your agreed project payment through Paystack.','payment-card-description'));
  const summary=el('div',undefined,'payment-amount-box'),label=el('div',undefined,'payment-amount-label');
  label.append(el('span',fixed?'Amount to pay':'Your agreed payment'),el('span',r.currency,'payment-currency'));
  summary.append(label,el('strong',fixed?pay.money(r.amount_minor,r.currency):'Set your amount','payment-card-amount'),el('p',fixed?'Confirm this amount at checkout.':'Enter your agreed amount on Paystack.','payment-amount-hint'));card.append(summary);
  const link=el('a',undefined,'payment-action');link.href=pay.safeUrl(r.url);link.rel='noopener noreferrer';link.setAttribute('aria-label','Continue to Paystack for '+r.title);const arrow=el('span','↗');arrow.setAttribute('aria-hidden','true');link.append(el('strong','Continue to Paystack'),arrow);card.append(link);
  const footer=el('div',undefined,'payment-card-footer'),mark=el('span',undefined,'payment-provider-symbol');mark.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)mark.append(el('i'));footer.append(mark,el('span','Checkout by'),el('strong','Paystack'));card.append(footer);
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
  try{if(!api?.configured||!pay)throw Error('Payment setup unavailable');
   const data=await api.request('/rest/v1/ruach_payment_links?select=title,description,provider,mode,currency,amount_minor,url,enabled,show_on_site&enabled=eq.true&show_on_site=eq.true&order=created_at.desc&limit=200',{signal:AbortSignal.timeout(8000)});
   if(!Array.isArray(data))throw Error('Payment list unavailable');
   rows=data.filter(r=>r.enabled===true&&r.show_on_site===true&&pay.validRow(r));
  }catch{rows=[];problem='We could not load payment options. Please try again or contact Ruacheon.';}
  finally{loading=false;ready=true;render();}
 }
 start();
})();
