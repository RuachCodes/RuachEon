'use strict';
const crypto=require('node:crypto');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ref=/^rch-[0-9a-f]{32}$/;
const providers=['paystack','flutterwave'];
const currencies=['NGN','USD','GBP','EUR','CAD','AUD','GHS','ZAR','KES','AED'];
function minor(value){const s=String(value??'');if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;const [a,b='']=s.split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));return Number.isSafeInteger(n)&&n>0&&n<=100000000000?n:null;}
function settings(){const base=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/$/,'');const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base)||!key)throw Error('Database configuration');return {base,key};}
async function jsonFetch(url,opts){const r=await fetch(url,{...opts,signal:AbortSignal.timeout(8500),redirect:'error'});const d=await r.json();if(!r.ok)throw Error('Upstream rejected request');return d;}
async function db(path,body){const {base,key}=settings(),headers={apikey:key};if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;if(body!==undefined)headers['Content-Type']='application/json';return jsonFetch(base+'/rest/v1/'+path,{headers,method:body===undefined?'GET':'POST',...(body===undefined?{}:{body:JSON.stringify(body)})});}
const rpc=(name,body)=>db('rpc/'+name,body);
function mode(){const m=process.env.RUACH_PAYMENT_MODE;if(!['test','live'].includes(m))throw Error('Payment mode not configured');return m;}
function secret(provider){const m=mode(),key=provider==='paystack'?process.env.PAYSTACK_SECRET_KEY:process.env.FLUTTERWAVE_SECRET_KEY;if(!key)throw Error('Gateway unavailable');if(provider==='paystack'&&!key.startsWith('sk_'+m+'_'))throw Error('Gateway key mode mismatch');if(provider==='flutterwave'&&(!key.startsWith('FLWSECK')||(m==='test')!==key.startsWith('FLWSECK_TEST')))throw Error('Gateway key mode mismatch');return key;}
function origin(){const s=process.env.RUACH_PUBLIC_ORIGIN;const u=new URL(s);if(u.protocol!=='https:'||u.origin!==s||u.username||u.password)throw Error('Public origin not configured');return s;}
function secureEqual(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y);}
function signed(provider,raw,headers){
 if(provider==='paystack'){const sig=headers['x-paystack-signature'];return secureEqual(sig,crypto.createHmac('sha512',secret(provider)).update(raw).digest('hex'));}
 const key=process.env.FLUTTERWAVE_WEBHOOK_SECRET;if(!key)return false;
 // v3 dashboard secret hash (legacy header); also accept the documented HMAC header if present.
 const h=headers['flutterwave-signature'];if(h!==undefined)return secureEqual(h,crypto.createHmac('sha256',key).update(raw).digest('base64'));
 return secureEqual(headers['verif-hash'],key);
}
async function gateway(provider,path,body){const base=provider==='paystack'?'https://api.paystack.co':'https://api.flutterwave.com/v3';const d=await jsonFetch(base+path,{headers:{Authorization:'Bearer '+secret(provider),'Content-Type':'application/json'},method:body===undefined?'GET':'POST',...(body===undefined?{}:{body:JSON.stringify(body)})});if(provider==='paystack'?d.status!==true:d.status!=='success')throw Error('Gateway rejected request');return d.data;}
function checkoutAllowed(provider,link){try{const u=new URL(link);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(provider==='paystack'?u.hostname==='checkout.paystack.com':u.hostname==='checkout.flutterwave.com');}catch{return false;}}
async function invoice(id){return (await db('ruach_invoices?select=id,invoice_number,content&id=eq.'+id+'&limit=1'))[0];}
async function attempt(reference){return (await db('ruach_invoice_attempts?select=*&reference=eq.'+reference+'&limit=1'))[0];}
async function summary(id){const row=await invoice(id);if(!row||!['issued','sent'].includes(row.content?.stage)||!providers.includes(row.content.autoGateway))return null;const a=await rpc('ruach_invoice_amounts',{v:row.content});const s=(await db('ruach_payment_settings?select=paystack_enabled,flutterwave_enabled&id=eq.1'))[0];let enabled=false;try{secret(row.content.autoGateway);origin();enabled=s?.[row.content.autoGateway+'_enabled']===true;}catch{}
 // Explicit customer-facing projection; never return raw content, provider, ledger or metadata.
 const v=row.content;
 const text=value=>typeof value==='string'?value:'';
 const cents=value=>{const str=String(value??'').trim()||'0';if(!/^\d+(?:\.\d{1,2})?$/.test(str))throw Error('Invalid invoice amount');const [whole,fraction='']=str.split('.');const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));if(!Number.isSafeInteger(n)||n>100000000000)throw Error('Invalid invoice amount');return n;};
 if(!currencies.includes(v.currency)||!Array.isArray(v.items)||v.items.length>50)throw Error('Invalid invoice details');
 const items=v.items.map(i=>{const qty=Number(i.qty),rate=cents(i.rate),amount=qty*rate;if(!Number.isSafeInteger(qty)||qty<1||qty>1000||!Number.isSafeInteger(amount))throw Error('Invalid invoice item');return {description:text(i.description),qty,rate,amount};});
 const subtotal=items.reduce((n,i)=>n+i.amount,0),discount=cents(v.discount),taxRate=cents(v.tax);
 const base=subtotal-discount,total=Number(a.total),paid=Number(a.paid),balance=Number(a.balance),tax=total-base;
 if(![subtotal,discount,taxRate,base,tax,total,paid,balance].every(Number.isSafeInteger)||base<0||taxRate>10000||tax<0||tax!==Number((BigInt(base)*BigInt(taxRate)+5000n)/10000n)||paid<0||balance<0||total-paid!==balance)throw Error('Invalid invoice amounts');
 return {invoice:row.invoice_number,currency:v.currency,total,paid,balance,enabled,
  details:{business:text(v.business),businessEmail:text(v.businessEmail),businessPhone:text(v.businessPhone),businessAddress:text(v.businessAddress),client:text(v.client),clientEmail:text(v.clientEmail),clientAddress:text(v.clientAddress),project:text(v.project),issued:text(v.issued),due:text(v.due),items,notes:text(v.notes),payment:text(v.payment)},
  breakdown:{subtotal,discount,tax,taxRate:taxRate/100}};}
async function start(id,amount){const reference='rch-'+crypto.randomBytes(16).toString('hex');const m=mode();const callback=origin()+'/payment-success.html?id='+id+'&receipt_ref='+reference;const row=await invoice(id);if(!row||!providers.includes(row.content?.autoGateway))throw Error('Checkout unavailable');secret(row.content.autoGateway);
 const a=await rpc('ruach_invoice_reserve',{p_invoice:id,p_reference:reference,p_amount:amount,p_mode:m});const provider=a.provider;let d;if(provider==='paystack')d=await gateway(provider,'/transaction/initialize',{email:a.email,amount:String(amount),currency:a.currency,reference,callback_url:callback});else d=await gateway(provider,'/payments',{tx_ref:reference,amount:(amount/100).toFixed(2),currency:a.currency,redirect_url:callback,customer:{email:a.email},customizations:{title:'Ruacheon invoice payment'}});
 const link=provider==='paystack'?d.authorization_url:d.link;if(!checkoutAllowed(provider,link)||(provider==='paystack'&&d.reference!==reference))throw Error('Invalid checkout response');return {url:link,reference};}
function verifiedData(provider,d,t){if(provider==='paystack'){if(d.status!=='success')return null;if(d.reference!==t.reference||d.domain!==t.mode)throw Error('Reference or payment mode mismatch');if(!Number.isSafeInteger(d.amount)||d.amount<=0||d.amount>100000000000||!/^\d+$/.test(String(d.id)))throw Error('Invalid received amount');return {currency:d.currency,amount:d.amount,transaction:String(d.id),date:d.paid_at};}if(d.status!=='successful')return null;if(d.tx_ref!==t.reference)throw Error('Reference mismatch');const amount=minor(d.amount);if(!amount||!/^\d+$/.test(String(d.id)))throw Error('Invalid received amount');return {currency:d.currency,amount,transaction:String(d.id),date:d.created_at};}
async function reconcile(t){if(t.status!=='pending')return {status:t.status};if(t.mode!==mode())throw Error('Payment mode mismatch');const d=await gateway(t.provider,t.provider==='paystack'?'/transaction/verify/'+t.reference:'/transactions/verify_by_reference?tx_ref='+t.reference);const v=verifiedData(t.provider,d,t);if(!v)return {status:'pending'};if(!currencies.includes(v.currency))throw Error('Invalid currency');const day=String(v.date||'').slice(0,10);return rpc('ruach_invoice_settle',{p_reference:t.reference,p_provider:t.provider,p_mode:t.mode,p_transaction:v.transaction,p_currency:v.currency,p_received:v.amount,p_date:/^\d{4}-\d{2}-\d{2}$/.test(day)?day:new Date().toISOString().slice(0,10)});}
async function receipt(id,reference){
 const r=(await db('ruach_invoice_receipts?select=id,reference,receipt_number,mode,snapshot&invoice_id=eq.'+id+'&reference=eq.'+reference+'&limit=1'))[0];
 if(!r)return null;
 const verificationUrl=origin()+'/receipt-verification.html?rid='+r.id;
 const QRCode=require('./vendor/QRCode');const qr=new QRCode(-1,0);qr.addData(verificationUrl);qr.make();
 return {...r.snapshot,number:r.receipt_number,reference:r.reference,mode:r.mode,verificationUrl,qr:qr.modules};
}
async function receiptCheck(id){
 const r=(await db('ruach_invoice_receipts?select=receipt_number,mode,snapshot&id=eq.'+id+'&limit=1'))[0];
 if(!r)return null;
 const s=r.snapshot;return {number:r.receipt_number,mode:r.mode,currency:s.currency,paymentDate:s.paymentDate,received:s.totals.received,balance:s.totals.balance};
}
module.exports={receipt,receiptCheck,uuid,ref,minor,providers,summary,start,attempt,reconcile,signed,verifiedData,checkoutAllowed};
