(() => {
 'use strict';
 const pay=window.RuachPay,api=window.RuachAPI,grid=document.getElementById('pay-public-links'),status=document.getElementById('pay-public-status');
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 let rows=[],filter='all',ready=false,problem='';
 function render(){grid.replaceChildren();if(!ready)return;if(problem){status.textContent=problem;status.dataset.kind='error';return;}
 const list=rows.filter(r=>filter==='all'||r.mode===filter);status.dataset.kind='';status.textContent=list.length?'':rows.length?'No options in this category. Select All to see the available payments.':'Online payment options are not available at the moment. Please contact Ruacheon for help.';
 for(const r of list){const card=el('article',undefined,'panel pay-public-card');card.append(el('span',r.mode==='fixed'?'Fixed amount':'Custom amount','pay-badge'),el('h3',r.title),el('p',r.description||'Complete your payment on Paystack.'),el('strong',r.mode==='fixed'?pay.money(r.amount_minor,r.currency):r.currency+' · Enter amount','pay-amount'),el('p',r.mode==='fixed'?'Check that the checkout displays this amount and currency.':'Enter your agreed amount on the Paystack page.','pay-help'));const link=el('a','Continue to Paystack ↗','pay-primary-link');link.href=pay.safeUrl(r.url);link.rel='noopener noreferrer';card.append(link);grid.append(card);}
 }
 document.querySelectorAll('[data-pay-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.payFilter;document.querySelectorAll('[data-pay-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render();});
 async function start(){try{if(!api?.configured)throw Error('Payment setup unavailable');const data=await api.request('/rest/v1/ruach_payment_links?select=title,description,provider,mode,currency,amount_minor,url,enabled,show_on_site&enabled=eq.true&show_on_site=eq.true&order=created_at.desc&limit=200',{signal:AbortSignal.timeout(8000)});if(!Array.isArray(data))throw Error('Payment list unavailable');rows=data.filter(r=>r.enabled&&r.show_on_site&&pay.validRow(r));}catch{problem='We could not load payment options. Please try again later or contact Ruacheon.';}finally{ready=true;render();}}
 start();
})();
