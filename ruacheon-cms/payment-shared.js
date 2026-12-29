(() => {
 'use strict';
 const currencies=['NGN','USD','GBP','EUR','CAD','AUD','GHS','ZAR','KES','AED'];
 const providers={paystack:'Paystack',flutterwave:'Flutterwave'};
 const patterns={paystack:/^https:\/\/paystack\.(?:com|shop)\/pay\/[A-Za-z0-9_-]+\/?$/,flutterwave:/^https:\/\/(?:www\.)?flutterwave\.com\/pay\/[A-Za-z0-9_-]+\/?$/};
 function safeUrl(value,provider){const s=String(value??'').trim();if(s.length>4000||!Object.hasOwn(patterns,provider))return '';const base=s.split(/[?#]/,1)[0];if(s.includes('#')||base.length>500||!patterns[provider].test(base))return '';if(s!==base){const query=s.slice(base.length+1);if(!query||!query.split('&').every(part=>/^(?:_gl|_ga|_gcl_au|utm_[a-z_]+)=[^&]*$/i.test(part)))return '';}return base;}
 function invoiceUrl(id){return checkoutUrl(id)?window.location.origin+'/invoice-payment.html?id='+encodeURIComponent(id):'';}
 function checkoutUrl(id){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id))?window.location.origin+'/api/payment?id='+encodeURIComponent(id):'';}
 function minor(value){
   const s=String(value??'').trim();
   if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Enter a positive amount with at most two decimal places.');
   const [whole,fraction='']=s.split('.');
   const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
   if(!Number.isSafeInteger(n)||n<1||n>100000000000)throw Error('Enter an amount from 0.01 to 1,000,000,000.');
   return n;
 }
 function money(n,c){return new Intl.NumberFormat('en-GB',{style:'currency',currency:currencies.includes(c)?c:'NGN',currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)/100);}
 function validRow(r){return r&&checkoutUrl(r.id)&&safeUrl(r.url,r.provider)&&currencies.includes(r.currency)&&(r.mode==='custom'&&r.amount_minor===null||r.mode==='fixed'&&Number.isSafeInteger(Number(r.amount_minor))&&Number(r.amount_minor)>0&&Number(r.amount_minor)<=100000000000);}
 function matches(r,currency,balance){return Boolean(validRow(r)&&r.enabled&&r.currency===currency&&Number.isSafeInteger(balance)&&balance>0&&(r.mode==='custom'||Number(r.amount_minor)===balance));}
 window.RuachPay={currencies,providers,safeUrl,checkoutUrl,invoiceUrl,minor,money,validRow,matches};
})();
