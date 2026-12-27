'use strict';
// Same-origin username sign-in. Credentials go to Auth, never queried from the database.
// Server-only secret resolves the email; a successful Supabase user token is returned.
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const fail=(code,message)=>res.status(code).json({error:message});
  if(req.method!=='POST'){res.setHeader('Allow','POST');return fail(405,'Method not allowed.');}
  if(req.headers.origin){let host;try{host=new URL(req.headers.origin).host;}catch{return fail(403,'Request not allowed.');}if(host!==req.headers.host)return fail(403,'Request not allowed.');}
  if(!String(req.headers['content-type']||'').startsWith('application/json'))return fail(415,'JSON required.');
  let body=req.body;try{if(typeof body==='string')body=JSON.parse(body);}catch{return fail(400,'Invalid request.');}
  const username=typeof body?.username==='string'?body.username.trim():'';
  const password=typeof body?.password==='string'?body.password:'';
  if(username.length<2||username.length>40||!password||password.length>1024)return fail(400,'Invalid username or password.');
  const base=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/$/,'');
  const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  const pub=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base)||!key||!pub)return fail(503,'Username sign-in is not configured. Use your email address.');
  try{
    const headers={'Content-Type':'application/json',apikey:key};
    if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
    const lookup=await fetch(base+'/rest/v1/rpc/ruach_admin_login_email',{method:'POST',headers,body:JSON.stringify({login_name:username}),signal:AbortSignal.timeout(8000)});
    if(!lookup.ok)return fail(503,'Username sign-in is temporarily unavailable. Use your email address.');
    const email=await lookup.json();
    // Submit an impossible random address on no match, so both failure paths
    // use the same Auth password endpoint and normal Auth throttling.
    const candidate=typeof email==='string'&&email?email:require('node:crypto').randomUUID()+'@invalid.example';
    const auth=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json',apikey:pub},body:JSON.stringify({email:candidate,password}),signal:AbortSignal.timeout(8000)});
    if(auth.status===429)return fail(429,'Too many attempts. Try again later.');
    if(!auth.ok||!email)return fail(401,'Invalid username or password.');
    const data=await auth.json();
    if(typeof data.access_token!=='string')return fail(401,'Invalid username or password.');
    // Verify actual admin membership with the user's own token before returning it.
    const check=await fetch(base+'/rest/v1/ruach_admins?select=user_id',{headers:{apikey:pub,Authorization:'Bearer '+data.access_token},signal:AbortSignal.timeout(8000)});
    const admins=check.ok?await check.json():null;
    if(!Array.isArray(admins)||admins.length!==1||admins[0].user_id!==data.user?.id)return fail(401,'Invalid username or password.');
    return res.status(200).json({access_token:data.access_token});
  }catch{return fail(503,'Username sign-in is temporarily unavailable. Use your email address.');}
};
