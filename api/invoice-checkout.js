'use strict';
const p=require('../server/invoice-payments.cjs');
async function rawBody(req){
 if(Buffer.isBuffer(req.rawBody))return req.rawBody;
 if(Buffer.isBuffer(req.body))return req.body;
 if(typeof req.body==='string')return Buffer.from(req.body);
 // Paystack's legacy Node example signs JSON.stringify(req.body).
 if(req.body&&typeof req.body==='object')return Buffer.from(JSON.stringify(req.body));
 let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>65536)throw Error('Body too large');chunks.push(Buffer.from(chunk));}
 return Buffer.concat(chunks);
}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
 const fail=(n,message)=>res.status(n).json({error:message});
 const action=req.query?.action;
 try{
  if(action==='webhook'){
   if(req.method!=='POST')return fail(405,'Method not allowed.');
   const provider=req.query?.provider;if(!p.providers.includes(provider))return fail(404,'Not found.');
   const raw=await rawBody(req);if(raw.length>65536)return fail(413,'Request too large.');
   if(!p.signed(provider,raw,req.headers))return fail(401,'Invalid signature.');
   const event=JSON.parse(raw.toString('utf8'));if(provider==='paystack'?event.event!=='charge.success':event.event!=='charge.completed')return res.status(200).json({received:true});
   const reference=provider==='paystack'?event.data?.reference:event.data?.tx_ref;
   if(typeof reference!=='string'||!p.ref.test(reference))return res.status(200).json({received:true});
   const t=await p.attempt(reference);if(!t||t.provider!==provider)return res.status(200).json({received:true});
   const result=await p.reconcile(t);if(result.status==='pending')return fail(503,'Payment verification pending.');
   return res.status(200).json({received:true});
  }
  if(req.method==='GET'&&action==='receipt-check'){
   const rid=req.query?.rid;if(typeof rid!=='string'||!p.uuid.test(rid))return fail(404,'Receipt not found.');
   const data=await p.receiptCheck(rid);return data?res.status(200).json(data):fail(404,'Receipt not found.');
  }
  const id=req.query?.id;if(typeof id!=='string'||!p.uuid.test(id))return fail(404,'Invoice unavailable.');
  if(req.method==='GET'){
   if(action==='receipt'){
    const reference=req.query?.reference;if(typeof reference!=='string'||!p.ref.test(reference))return fail(404,'Receipt not found.');
    const data=await p.receipt(id,reference);return data?res.status(200).json(data):fail(404,'Receipt not found.');
   }
   const data=await p.summary(id);return data?res.status(200).json(data):fail(404,'Invoice unavailable.');
  }
  if(req.method!=='POST')return fail(405,'Method not allowed.');
  const raw=await rawBody(req);if(raw.length>65536)return fail(413,'Request too large.');const body=JSON.parse(raw.toString('utf8'));
  if(action==='start'){
   const amount=p.minor(body.amount);if(!amount)return fail(400,'Enter a valid payment amount.');
   return res.status(200).json(await p.start(id,amount));
  }
  if(action==='verify'){
   const reference=body.reference;if(typeof reference!=='string'||!p.ref.test(reference))return fail(400,'Invalid payment reference.');
   const t=await p.attempt(reference);if(!t||t.invoice_id!==id)return fail(404,'Payment not found.');
   return res.status(200).json(await p.reconcile(t));
  }
  return fail(404,'Not found.');
 }catch{return fail(503,'Payment service unavailable or payment requires review. Please retry or contact Ruacheon.');}
};
module.exports.config={api:{bodyParser:false}};
