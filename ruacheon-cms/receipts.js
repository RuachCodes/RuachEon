(() => {
'use strict';
const q=new URLSearchParams(location.search),id=q.get('id'),ref=q.get('receipt_ref'),rid=q.get('rid');
const el=x=>document.getElementById(x),put=(x,value)=>{el(x).textContent=value??'';};
const money=(n,c)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:c,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
const date=x=>x||'—';const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
let busy=false,receipt;
async function get(url,body){const r=await fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});if(r.status===404)return null;if(!r.ok)throw Error('Unavailable');return r.json();}
function row(parent,name,value,cls=''){const d=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');d.className='total-line '+cls;a.textContent=name;b.textContent=value;d.append(a,b);parent.append(d);}
function drawQR(canvas,matrix){const n=matrix.length+8,scale=5;canvas.width=canvas.height=n*scale;const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#171717';matrix.forEach((r,y)=>r.forEach((v,x)=>{if(v)c.fillRect((x+4)*scale,(y+4)*scale,scale,scale);}));}
function render(r){const d=r.details,t=r.totals,m=n=>money(n,r.currency);receipt=r;
 put('headline',r.mode==='test'?'Test payment verified.':'Payment verified.');put('message','Your official receipt is ready to download.');put('number',r.number);put('status',r.mode==='test'?'TEST PAYMENT — NOT LIVE':t.balance===0?'FULLY PAID':'PARTIALLY PAID');
 put('from',[d.business,d.businessEmail,d.businessPhone,d.businessAddress].filter(Boolean).join('\n'));put('to',[d.client,d.clientEmail,d.clientAddress].filter(Boolean).join('\n'));put('invoice',r.invoice);put('date',date(r.paymentDate));put('currency',r.currency);put('dates',date(d.issued)+' / '+date(d.due));put('project',d.project?'PROJECT: '+d.project:'INVOICE ITEMS');put('notes',d.notes);put('reference','Payment reference: '+r.reference);
 const items=el('items');items.replaceChildren();for(const x of d.items){const tr=document.createElement('tr');for(const value of [x.description,x.qty,m(x.rate),m(x.amount)]){const cell=document.createElement('td');cell.textContent=value;tr.append(cell);}items.append(tr);}
 const totals=el('totals');totals.replaceChildren();for(const [k,v,c] of [['Subtotal',t.subtotal],['Discount',t.discount],['Tax ('+(d.tax||0)+'%)',t.tax],['Invoice total',t.total],['Previously paid',t.previous],['This payment',t.received,'highlight'],['Total paid',t.paid],['Balance at payment',t.balance,'balance']])row(totals,k,m(v),c);
 drawQR(el('qr'),r.qr);el('verify-link').href=r.verificationUrl;el('receipt').hidden=false;el('download').hidden=false;el('retry').hidden=true;window.RuachReview?.enable(r);
}
async function load(){if(busy)return;busy=true;el('retry').disabled=true;try{
 if(el('check')){if(!uuid.test(rid||'')){put('headline','Receipt not found.');put('message','Check the verification link.');return;}const r=await get('/api/invoice-checkout?action=receipt-check&rid='+encodeURIComponent(rid));if(!r){put('headline','Receipt not found.');put('message','No matching record was found.');return;}put('headline',r.mode==='test'?'Test receipt verified.':'Receipt verified.');put('message','This receipt number matches a stored payment record.');put('check-status',r.mode==='test'?'TEST — NOT LIVE':'Official receipt record');const t=el('check-totals');t.replaceChildren();for(const [k,v] of [['Receipt number',r.number],['Payment date',r.paymentDate],['Amount received',money(r.received,r.currency)],['Balance at payment',money(r.balance,r.currency)]])row(t,k,v);el('check').hidden=false;return;}
 if(!uuid.test(id||'')||!/^rch-[0-9a-f]{32}$/.test(ref||'')){put('headline','Receipt unavailable.');put('message','Please use the original receipt link.');return;}
 const endpoint='/api/invoice-checkout?id='+encodeURIComponent(id);el('invoice-link').href='/invoice-payment.html?id='+encodeURIComponent(id);el('invoice-link').hidden=false;
 const receiptUrl=endpoint+'&action=receipt&reference='+encodeURIComponent(ref);let r=await get(receiptUrl);if(r){render(r);return;}
 const v=await get(endpoint+'&action=verify',{reference:ref});if(v?.status==='verified'){r=await get(receiptUrl);if(r){render(r);return;}put('headline','Payment verified.');put('message','This payment has no saved receipt yet. Contact Ruacheon for a copy of your payment record.');}
 else if(v?.status==='review'){put('headline','Payment under review.');put('message','Please contact Ruacheon before making another payment.');}
 else if(v?.status==='pending'){put('headline','Payment not confirmed yet.');put('message','If you completed payment, check again shortly. Do not pay again until the status is confirmed.');}
 else{put('headline','Payment unavailable.');put('message','Check your receipt link or contact Ruacheon.');}
 }catch{put('headline','Unable to check payment.');put('message','Please check again shortly or contact Ruacheon.');}finally{busy=false;el('retry').disabled=false;}}
el('retry').onclick=load;
if(el('download'))el('download').onclick=async()=>{if(!receipt)return;el('download').disabled=true;try{await window.RuachReceiptExport.download(receipt,money,date);}catch{put('message','PDF download failed. Please try again.');}finally{el('download').disabled=false;}};
load();
})();
