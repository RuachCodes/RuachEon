(() => {
 'use strict';
 const currencies=['NGN','USD','GBP','EUR','CAD','AUD','GHS','ZAR','KES','AED'];
 function safeUrl(value){
   const s=String(value??'').trim();
   // Paystack's public, reusable payment-page URL only; no secrets, queries or arbitrary websites.
   return /^https:\/\/paystack\.(?:com|shop)\/pay\/[A-Za-z0-9_-]+\/?$/.test(s)&&s.length<=500?s:'';
 }
 function minor(value){
   const s=String(value??'').trim();
   if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Enter a positive amount with at most two decimal places.');
   const [whole,fraction='']=s.split('.');
   const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
   if(!Number.isSafeInteger(n)||n<1||n>100000000000)throw Error('Enter an amount from 0.01 to 1,000,000,000.');
   return n;
 }
 function money(n,c){return new Intl.NumberFormat('en-GB',{style:'currency',currency:currencies.includes(c)?c:'NGN',currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)/100);}
 function validRow(r){return r&&r.provider==='paystack'&&safeUrl(r.url)&&currencies.includes(r.currency)&&(r.mode==='custom'&&r.amount_minor===null||r.mode==='fixed'&&Number.isSafeInteger(Number(r.amount_minor))&&Number(r.amount_minor)>0&&Number(r.amount_minor)<=100000000000);}
 function matches(r,currency,balance){return Boolean(validRow(r)&&r.enabled&&r.currency===currency&&Number.isSafeInteger(balance)&&balance>0&&(r.mode==='custom'||Number(r.amount_minor)===balance));}
 window.RuachPay={currencies,safeUrl,minor,money,validRow,matches};
})();
