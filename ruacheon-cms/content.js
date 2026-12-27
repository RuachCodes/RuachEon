(() => {
 const page=decodeURIComponent(location.pathname.split('/').pop()||'index.html').replace(/^(?!.*\.html$)(.+)$/,'$1.html');
 const query='/rest/v1/ruach_content?select=content&page=eq.'+encodeURIComponent(page);
 const api=window.RuachAPI;
 const read=async()=>{try{if(!api?.configured)return {};const rows=await api.request(query,{signal:AbortSignal.timeout(5000)});return rows[0]?.content||{};}catch(e){console.warn('Page content unavailable; original content retained.',e);return {};}};
 const ready=read();
 const direct=n=>Array.from(n.childNodes).filter(x=>x.nodeType===3&&x.textContent.trim());
 const url=(v,kind)=>{try{const u=new URL(v,location.origin+'/');return (kind==='href'?['https:','http:','mailto:','tel:','whatsapp:']:['https:','http:']).includes(u.protocol)?v:null;}catch{return null;}};
 const attrNames=['href','src','poster','alt','title','placeholder','aria-label'];
 const color=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:'';
 const nodes=()=>Array.from(document.querySelectorAll('[data-rcontent]'));
 const describe=()=>nodes().map(n=>{
  const attrs={};for(const k of attrNames)if(n.hasAttribute(k))attrs[k]=n.getAttribute(k);
  return {id:n.dataset.rcontent,tag:n.tagName.toLowerCase(),label:n.getAttribute('id')||'',text:direct(n).map(t=>t.textContent),attrs,section:['SECTION','ARTICLE','HEADER','FOOTER','MAIN','DIV','LI','FORM'].includes(n.tagName),sample:(n.textContent||'').trim().replace(/\s+/g,' ').slice(0,95)};
 }).filter(x=>x.text.length||Object.keys(x.attrs).length||x.section);
 function apply(data){
  const items=data?.elements||{};
  for(const n of nodes()){
   const p=items[n.dataset.rcontent];if(!p||typeof p!=='object')continue;
   if(p.hidden===true)n.style.setProperty('display','none','important');
   if(Array.isArray(p.text))direct(n).forEach((t,i)=>{if(typeof p.text[i]==='string')t.textContent=p.text[i];});
   for(const k of attrNames){const v=p.attrs?.[k];if(typeof v!=='string'||!n.hasAttribute(k))continue;if(['src','href','poster'].includes(k)&&!url(v,k))continue;n.setAttribute(k,v);if(k==='src'&&n.tagName==='SOURCE')n.parentElement?.load?.();}
   if(color(p.color))n.style.setProperty('color',p.color,'important');
   if(color(p.background))n.style.setProperty('background-color',p.background,'important');
   if(p.backgroundImage&&url(p.backgroundImage,'src'))n.style.backgroundImage='url('+JSON.stringify(new URL(p.backgroundImage,location.origin+'/').href)+')';
  }
  if(typeof data?.seo?.title==='string'&&data.seo.title.trim())document.title=data.seo.title;
  if(data?.seo?.favicon&&url(data.seo.favicon,'src')){let f=document.querySelector('link[rel~=icon]');if(!f){f=document.createElement('link');f.rel='icon';document.head.append(f);}f.href=data.seo.favicon;}
  if(typeof data?.seo?.description==='string'){let m=document.querySelector('meta[name=description]');if(!m){m=document.createElement('meta');m.name='description';document.head.append(m);}m.content=data.seo.description;}
  document.querySelectorAll('[data-r-added]').forEach(n=>n.remove());
  for(const b of Array.isArray(data?.blocks)?data.blocks:[]){
   if(b.hidden)continue;const section=document.createElement('section');section.dataset.rAdded='true';section.style.cssText='position:relative;max-width:1100px;margin:28px auto;padding:32px 20px;text-align:center;';
   if(color(b.background))section.style.backgroundColor=b.background;
   const title=document.createElement('h2');title.className='text-3xl font-bold flame-gradient mb-5';title.textContent=b.title||'';section.append(title);
   if(b.image&&url(b.image,'src')){const im=document.createElement('img');im.src=b.image;im.alt=b.title||'';im.style.cssText='max-width:100%;width:min(100%,700px);max-height:440px;object-fit:contain;margin:12px auto;border-radius:12px';section.append(im);}
   const text=document.createElement('p');text.className='text-lg leading-relaxed';text.style.whiteSpace='pre-wrap';text.textContent=b.text||'';section.append(text);
   if(b.button&&b.link&&url(b.link,'href')){const a=document.createElement('a');a.className='btn-flame inline-block mt-6 px-6 py-3 rounded-xl';a.href=b.link;a.textContent=b.button;section.append(a);}
   const anchor=nodes().find(n=>n.dataset.rcontent===b.before&&['SECTION','ARTICLE','MAIN','FOOTER'].includes(n.tagName));const target=anchor||document.querySelector('footer');if(target)target.before(section);else document.body.append(section);
  }
 }
 window.RuachContent={page,ready,describe,apply,url};
 document.addEventListener('DOMContentLoaded',()=>{if(!(self!==top&&new URLSearchParams(location.search).has('ruach-editor')))ready.then(apply);},{once:true});
})();

// Add the payment route without altering existing editable content or links.
document.addEventListener('DOMContentLoaded',()=>{
 if(self!==top&&new URLSearchParams(location.search).has('ruach-editor'))return;
 function addPaymentLink(target,classes){
  if(!target||target.querySelector('[data-ruach-pay-link]'))return;
  const a=document.createElement('a');a.href='/payments.html';a.textContent='Pay online';a.className=classes;a.dataset.ruachPayLink='true';target.append(a);
 }
 addPaymentLink(document.getElementById('more-dropdown'),'block px-5 py-3 hover:bg-orange-900/30 hover:text-orange-300 transition-colors');
 addPaymentLink(document.querySelector('#mobile-menu nav'),'block py-3 px-4 border border-orange-500 rounded-xl text-center font-semibold hover:text-orange-400');
 const hero=document.querySelector('section [data-rcontent="e51"]');
 if((location.pathname==='/'||location.pathname==='/index.html')&&hero?.parentElement){
  const wrap=document.createElement('div');wrap.style.marginTop='24px';hero.after(wrap);
  addPaymentLink(wrap,'inline-block px-8 py-3 border border-orange-500 rounded-xl font-semibold text-orange-400 hover:bg-orange-900/20');
 }
});
