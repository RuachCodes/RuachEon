window.RuachAPI = (() => {
  const config = window.RUACHEON_CONFIG || {};
  const base = String(config.url || '').replace(/\/$/, '');
  const key = config.publicKey || '';
  const configured = /^https:\/\//.test(base) && !!key && !key.startsWith('sb_secret_');
  async function request(path, {token, method='GET', body, headers={}, signal}={}) {
    if (!configured) throw Error('Supabase is not configured. See the setup guide.');
    const h = {apikey:key, ...headers};
    if (token) h.Authorization = 'Bearer '+token;
    else if (key.startsWith('eyJ')) h.Authorization = 'Bearer '+key;
    if (body !== undefined && !(body instanceof Blob)) {
      h['Content-Type']='application/json'; body=JSON.stringify(body);
    }
    const res=await fetch(base+path,{method,headers:h,body,signal});
    const raw=await res.text(); let data;
    try { data=JSON.parse(raw); } catch { data=raw; }
    if(!res.ok) throw Error(data?.message || data?.msg || data?.error_description || data?.error || 'Request failed ('+res.status+')');
    return data;
  }
  return {configured,request,base};
})();
