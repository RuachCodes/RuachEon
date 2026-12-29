'use strict';
// Public list returns only neutral metadata. A checkout ID is a shareable bearer link.
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowed={
 paystack:/^https:\/\/paystack\.(?:com|shop)\/pay\/[A-Za-z0-9_-]+\/?$/,
 flutterwave:/^https:\/\/(?:www\.)?flutterwave\.com\/pay\/[A-Za-z0-9_-]+\/?$/
};
const neutral=s=>String(s??'').replace(/https?:\/\/\S+/gi,'').replace(/paystack|flutterwave/gi,'online payment').trim();
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 const fail=(status,message)=>res.status(status).json({error:message});
 if(req.method!=='GET'){res.setHeader('Allow','GET');return fail(405,'Method not allowed.');}
 const id=req.query?.id;
 if(id!==undefined&&(typeof id!=='string'||!idPattern.test(id)))return fail(404,'Payment option unavailable.');
 const base=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/$/,'');
 const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base)||!key)return fail(503,'Payment service temporarily unavailable.');
 const headers={apikey:key};
 if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 async function read(query){
  const response=await fetch(base+'/rest/v1/'+query,{headers,signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Read failed');
  const data=await response.json();
  if(!Array.isArray(data))throw Error('Unexpected response');
  return data;
 }
 try{
  const settings=(await read('ruach_payment_settings?select=paystack_enabled,flutterwave_enabled&id=eq.1'))[0];
  if(!settings)throw Error('Missing settings');
  const providers=Object.keys(allowed).filter(p=>settings[p+'_enabled']===true);
  if(!providers.length)return id?fail(404,'Payment option unavailable.'):res.status(200).json([]);
  const query='ruach_payment_links?select=id,title,description,provider,mode,currency,amount_minor,url&enabled=eq.true&provider=in.('+providers.join(',')+')'+(id?'&id=eq.'+id+'&limit=1':'&show_on_site=eq.true&order=created_at.desc&limit=200');
  const rows=(await read(query)).filter(r=>providers.includes(r.provider)&&typeof r.url==='string'&&r.url.length<=500&&allowed[r.provider].test(r.url)&&idPattern.test(r.id));
  if(id){
   const row=rows.find(r=>r.id.toLowerCase()===id.toLowerCase());
   if(!row)return fail(404,'Payment option unavailable. Please contact Ruacheon.');
   res.setHeader('Location',row.url);
   return res.status(302).end();
  }
  return res.status(200).json(rows.map(({id,title,description,mode,currency,amount_minor})=>({id,title:neutral(title)||'Online payment',description:neutral(description),mode,currency,amount_minor})));
 }catch{return fail(503,'Payment service temporarily unavailable.');}
};
