(() => {
'use strict';
const q=new URLSearchParams(location.search),id=q.get('id'),reference=q.get('reference')||q.get('trxref')||q.get('tx_ref');
if(id&&reference&&/^[0-9a-f-]{36}$/i.test(id)&&/^rch-[0-9a-f]{32}$/.test(reference)){location.replace('/payment-success.html?id='+encodeURIComponent(id)+'&receipt_ref='+encodeURIComponent(reference));return;}
const el=id=>document.getElementById(id),status=el('inv-status'),form=el('inv-form'),amount=el('inv-amount'),button=el('inv-pay'),refresh=el('inv-refresh');
const topForm=el('inv-top-form'),topAmount=el('inv-top-amount'),topButton=el('inv-top-pay');
const setBusy=value=>{busy=value;refresh.disabled=value;button.disabled=value;topButton.disabled=value;amount.disabled=value;topAmount.disabled=value;};
const endpoint='/api/invoice-checkout?id='+encodeURIComponent(id||'');let busy=false,summary,verifiedNotice='';
const money=(n,c)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:c,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
const dateLabel=value=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return '—';const d=new Date(value+'T00:00:00Z');return Number.isNaN(d.valueOf())?'—':new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(d);};
const put=(id,value)=>{el(id).textContent=value??'';};
function lines(id,values){const dest=el(id);dest.replaceChildren();for(const value of values.filter(Boolean)){const p=document.createElement('p');p.textContent=value;dest.append(p);}}
function section(sectionId,textId,value){put(textId,value);el(sectionId).hidden=!value;}
function render(s){
 const d=s.details,b=s.breakdown,c=s.currency;
 if(!d||!b||!Array.isArray(d.items))throw Error('Invoice details unavailable');
 const m=n=>money(n,c);
 put('invoice-number',s.invoice);put('inv-business',d.business||'Ruacheon');
 lines('inv-from',[d.business||'Ruacheon',d.businessEmail,d.businessPhone,d.businessAddress]);lines('inv-to',[d.client,d.clientEmail,d.clientAddress]);
 put('inv-issued',dateLabel(d.issued));put('inv-due',dateLabel(d.due));put('inv-doc-currency',c);put('inv-project',d.project?'Project: '+d.project:'');el('inv-project').hidden=!d.project;
 const items=el('inv-items');items.replaceChildren();for(const i of d.items){const tr=document.createElement('tr');for(const val of [i.description,i.qty,m(i.rate),m(i.amount)]){const td=document.createElement('td');td.textContent=val;tr.append(td);}items.append(tr);}
 const badge=el('inv-badge');badge.textContent=s.balance===0?'Paid':s.paid>0?'Partially paid':'Pending';badge.dataset.state=s.balance===0?'paid':'pending';
 put('inv-subtotal',m(b.subtotal));put('inv-discount',m(b.discount));put('inv-tax-label','Tax ('+b.taxRate+'%)');put('inv-tax',m(b.tax));put('inv-doc-total',m(s.total));put('inv-doc-paid',m(s.paid));put('inv-doc-balance',m(s.balance));put('inv-total',m(s.total));put('inv-paid',m(s.paid));put('inv-balance',m(s.balance));put('inv-currency',c);
 section('inv-instructions-section','inv-instructions',d.payment);section('inv-notes-section','inv-notes',d.notes);
 const message=el('inv-payment-message');message.textContent=s.balance===0?'This invoice is fully paid. Thank you.':!s.enabled?'Online payment is currently unavailable. Please contact Ruacheon.':'';message.hidden=!message.textContent;
 form.hidden=topForm.hidden=!s.enabled||s.balance<=0;el('inv-hero-safe').hidden=!topForm.hidden;put('inv-top-balance',m(s.balance));put('inv-top-currency',c);amount.max=topAmount.max=(s.balance/100).toFixed(2);amount.value=topAmount.value=amount.max;el('inv-details').hidden=false;
}
async function api(action,body){const response=await fetch(endpoint+(action?'&action='+action:''),{cache:'no-store',referrerPolicy:'no-referrer',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('Unavailable');return response.json();}
async function load(verify=true){if(busy)return;setBusy(true);status.textContent='Checking invoice…';try{
 if(verify&&reference){try{const v=await api('verify',{reference});verifiedNotice=v.status==='verified'?'Payment verified.':v.status==='review'?'Payment received; please contact us for review.':'Payment confirmation is pending. Refresh again shortly.';}catch{verifiedNotice='Payment verification is not yet available. Please refresh or contact us.';}}
 const fresh=await api();render(fresh);summary=fresh;status.textContent=[verifiedNotice,summary.balance===0?'Invoice fully paid.':!summary.enabled?'Online payment is currently unavailable.':summary.paid>0?'Partially paid.':'Awaiting payment.'].filter(Boolean).join(' ');
 }catch{summary=null;form.hidden=topForm.hidden=true;el('inv-hero-safe').hidden=false;el('inv-details').hidden=true;status.textContent='Invoice unavailable. Please contact Ruacheon or refresh.';}finally{setBusy(false);}}
// Both payment controls share one validation/checkout path and one in-flight lock.
async function startCheckout(e,source,field){e.preventDefault();if(busy||!summary||source.hidden||!source.reportValidity())return;setBusy(true);status.textContent='Preparing secure checkout…';try{const result=await api('start',{amount:field.value});const url=new URL(result.url);if(url.protocol!=='https:')throw Error('Invalid checkout');location.assign(url.href);}catch{status.textContent='Checkout could not be started. Refresh your invoice and try again.';setBusy(false);}}
amount.oninput=()=>{topAmount.value=amount.value;};
topAmount.oninput=()=>{amount.value=topAmount.value;};
form.onsubmit=e=>startCheckout(e,form,amount);
topForm.onsubmit=e=>startCheckout(e,topForm,topAmount);
refresh.onclick=()=>load();load();
})();
