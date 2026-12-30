(() => {
 const $=id=>document.getElementById(id);
 const root=$('content-workspace');
 const names={'index.html':'Home','services.html':'Services','portfolio.html':'Portfolio overview','portfolio-web.html':'Website designs','portfolio-graphics.html':'Graphics & logos','portfolio-email.html':'Email marketing','portfolio-video.html':'Video editing','pricing.html':'Pricing','about.html':'About','team.html':'Team','hire us.html':'Hire us','testimonial.html':'Testimonials','contact.html':'Contact','blog.html':'Blog page'};
 const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
 const btn=(txt,fn,cls='')=>{const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b;};
 const req=(path,opts)=>window.RuachAdmin.request(path,opts);
 let page='index.html',state={},fields=[],frame=null,mode='overview',dirty=false,busy=false,baseline={},selected='',status=null,seq=0;
 const msg=t=>{if(status)status.textContent=t;};
 const mark=()=>{dirty=true;msg('Unsaved changes. Click Publish changes to update the live website.');};
 function confirmLeave(){return (mode!=='reviews'||window.RuachReviews.canLeave())&&(mode!=='payments'||window.RuachPayments.canLeave())&&(mode!=='invoices'||window.RuachInvoices.canLeave())&&!window.RuachAccount.busy()&&!busy&&(!dirty||confirm('Discard unpublished changes?'));}
 function input(parent,label,val,change,opt={}){
  const wrap=el('label',label);let f=el(opt.multi?'textarea':'input');if(opt.multi)f.rows=opt.rows||4;else f.type=opt.type||'text';
  f.value=val??'';f.oninput=()=>{change(f.value);mark();};wrap.append(f);parent.append(wrap);
  if(opt.upload){
   const file=el('input');file.type='file';file.accept=opt.video?'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm':'image/jpeg,image/png,image/webp,image/gif';
   file.onchange=async()=>{const upload=file.files[0];if(!upload)return;const formats={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm'};if(!formats[upload.type]||upload.size>50*1024*1024){msg('Choose a supported file under 50 MB.');return;}
    busy=true;msg('Uploading…');try{const key=crypto.randomUUID()+'.'+formats[upload.type];await req('/storage/v1/object/ruacheon-media/'+key,{method:'POST',body:upload,headers:{'Content-Type':upload.type,'x-upsert':'false'}});f.value=window.RuachAPI.base+'/storage/v1/object/public/ruacheon-media/'+key;change(f.value);mark();}catch(e){msg('Upload failed: '+e.message);}finally{busy=false;file.value='';}};wrap.append(file);
  }
  return f;
 }
 function check(parent,label,value,change){const w=el('label',undefined,'check');const c=el('input');c.type='checkbox';c.checked=!!value;c.onchange=()=>{change(c.checked);mark();};w.append(c,document.createTextNode(label));parent.append(w);}
 async function load(p){const rows=await req('/rest/v1/ruach_content_editor?select=content&page=eq.'+encodeURIComponent(p));return rows[0]?.content||{};}
 function shell(title,sub){root.replaceChildren();const head=el('div',undefined,'heading');const left=el('div');left.append(el('h1',title),el('p',sub));head.append(left,btn('Publish changes',save,'primary'));root.append(head);status=el('p','','cms-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');root.append(status);}
 async function save(){
  if(busy)return;
  if(mode==='blog'&&!(state.blogPosts||[]).some(p=>p.active&&p.title.trim()&&p.body.trim())){msg('Keep at least one complete article in the daily rotation.');return;}
  busy=true;msg('Publishing…');
  try{await req('/rest/v1/rpc/ruach_publish_content',{method:'POST',body:{p_page:page,p_content:state}});dirty=false;msg('Published successfully. Refresh the public page to see your changes.');if(mode==='pages'&&frame)frame.src=encodeURI('/'+page)+'?ruach-editor=1&v='+Date.now();}
  catch(e){msg('Could not publish: '+e.message);}finally{busy=false;}
 }
 async function open(next,p){
  if(!confirmLeave())return;if(mode==='account')window.RuachAccount.close();if(mode==='invoices')window.RuachInvoices.close();if(mode==='payments')window.RuachPayments.close();if(mode==='reviews')window.RuachReviews.close();const ticket=++seq;mode=next;dirty=false;
  for(const k of ['overview','portfolio','pages','blog','invoices','payments','reviews','account']){const tab=$('tab-'+k);if(k===mode)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');}
  $('overview-workspace').hidden=mode!=='overview';$('portfolio-workspace').hidden=mode!=='portfolio';root.hidden=!['pages','blog'].includes(mode);$('account-workspace').hidden=mode!=='account';$('invoices-workspace').hidden=mode!=='invoices';$('payments-workspace').hidden=mode!=='payments';$('reviews-workspace').hidden=mode!=='reviews';
  closeDrawer(false);
  if(mode==='reviews'){root.replaceChildren();window.scrollTo(0,0);window.RuachReviews.open();return;}
  if(mode==='payments'){root.replaceChildren();window.scrollTo(0,0);window.RuachPayments.open();return;}
  if(mode==='invoices'){root.replaceChildren();window.scrollTo(0,0);window.RuachInvoices.open();return;}
  if(mode==='account'){root.replaceChildren();window.scrollTo(0,0);window.RuachAccount.open();return;}
  if(mode==='portfolio'||mode==='overview'){root.replaceChildren();window.scrollTo(0,0);return;}
  page=mode==='blog'?'blog.html':p||'index.html';state={};busy=true;
  shell(mode==='blog'?'Blog manager':'Website editor',mode==='blog'?'Manage the articles in your automatic daily rotation.':'Choose a page and select the content you want to edit.');
  window.scrollTo(0,0);msg('Loading content…');
  try{const data=await load(page);if(ticket!==seq)return;state=data;state.elements=state.elements||{};state.blocks=state.blocks||[];state.seo=state.seo||{};
   if(mode==='blog'){if(!Array.isArray(state.blogPosts)){const response=await fetch('/ruacheon-cms/blog-defaults.json');if(!response.ok)throw Error('Default articles unavailable');state.blogPosts=await response.json();}renderBlog();}
   else renderPages();msg('');
  }catch(e){msg('Unable to load content: '+e.message+' — run phase2.sql in Supabase first.');}
  finally{if(ticket===seq)busy=false;}
 }
 function renderPages(){
  fields=[];selected='';
  const controls=el('div',undefined,'toolbar panel');const label=el('label','Page');const sel=el('select');for(const [k,v] of Object.entries(names))sel.append(new Option(v,k));sel.value=page;sel.onchange=()=>{if(!confirmLeave()){sel.value=page;return;}dirty=false;open('pages',sel.value);};label.append(sel);controls.append(label,btn('Open live page',()=>window.open(encodeURI('/'+page),'_blank','noopener')),btn('Add content section',()=>{state.blocks.push({title:'New section',text:'',image:'',button:'',link:'',hidden:false});mark();renderBlocks();}));root.append(controls);
  const editor=el('div',undefined,'cms-editor');const side=el('div',undefined,'panel cms-sidebar');const preview=el('div',undefined,'panel cms-preview');editor.dataset.view='fields';editor.append(side,preview);
  const switcher=el('div',undefined,'editor-switcher');const fieldsButton=btn('Edit content',()=>setEditorView('fields'));const previewButton=btn('Page preview',()=>setEditorView('preview'));switcher.append(fieldsButton,previewButton);root.append(switcher,editor);
  function setEditorView(view){editor.dataset.view=view;fieldsButton.setAttribute('aria-pressed',String(view==='fields'));previewButton.setAttribute('aria-pressed',String(view==='preview'));}
  setEditorView('fields');
  const search=input(side,'Search text, media or sections','',()=>{});search.oninput=()=>populate();
  const list=el('select');list.size=9;list.setAttribute('aria-label','Editable content');side.append(list);
  const props=el('div',undefined,'cms-props');side.append(props);
  const seo=el('details');seo.append(el('summary','Page title and SEO'));side.append(seo);
  const blocks=el('details');blocks.open=true;blocks.append(el('summary','Additional sections'));side.append(blocks);
  const blockBody=el('div',undefined,'cms-props');blocks.append(blockBody);
  const populate=()=>{const q=search.value.trim().toLowerCase();list.replaceChildren();for(const f of fields){const text=[f.tag,f.label,f.text.join(' '),f.sample,Object.values(f.attrs).join(' ')].join(' ');if(q&&!text.toLowerCase().includes(q))continue;list.append(new Option(f.tag.toUpperCase()+' • '+(f.text.join(' ').trim()||f.attrs.src||f.attrs.href||f.label||f.sample||f.id).slice(0,90),f.id));}list.value=selected;};
  const edit=id=>{selected=id;list.value=id;props.replaceChildren();const f=fields.find(x=>x.id===id);if(!f)return;
   const value=state.elements[id]||{};state.elements[id]=value;
   props.append(el('h3',f.tag.toUpperCase()+' • '+(f.label||f.id)));
   f.text.forEach((v,i)=>input(props,'Text '+(i+1),value.text?.[i]??v,t=>{value.text=value.text||f.text.slice();value.text[i]=t;},{multi:v.length>70}));
   for(const [k,v] of Object.entries(f.attrs))input(props,k==='src'?'Media URL':k==='href'?'Link destination':k,value.attrs?.[k]??v,t=>{value.attrs=value.attrs||{};value.attrs[k]=t;},{upload:['src','poster'].includes(k),video:f.tag==='source'||f.tag==='video'});
   input(props,'Text colour (hex, optional)',value.color||'',t=>value.color=t);
   input(props,'Background colour (hex, optional)',value.background||'',t=>value.background=t);
   if(f.section)input(props,'Background image URL',value.backgroundImage||'',t=>value.backgroundImage=t,{upload:true});
   check(props,'Hide this element on the website',value.hidden,t=>value.hidden=t);
   props.append(btn('Restore original element',()=>{delete state.elements[id];mark();edit(id);}));
  };
  list.onchange=()=>edit(list.value);
  function renderBlocks(){blockBody.replaceChildren();for(const [i,b] of state.blocks.entries()){const details=el('details');details.open=i===state.blocks.length-1;details.append(el('summary',b.title||'Section '+(i+1)));input(details,'Heading',b.title,t=>b.title=t);input(details,'Content',b.text,t=>b.text=t,{multi:true});input(details,'Image URL',b.image,t=>b.image=t,{upload:true});input(details,'Button label',b.button,t=>b.button=t);input(details,'Button destination',b.link,t=>b.link=t);input(details,'Background colour (hex)',b.background,t=>b.background=t);const placement=el('label','Place before');const position=el('select');position.append(new Option('Footer (default)',''));for(const f of fields.filter(f=>['section','article','main'].includes(f.tag)))position.append(new Option((f.sample||f.label||f.id).slice(0,80),f.id));position.value=b.before||'';position.onchange=()=>{b.before=position.value;mark();};placement.append(position);details.append(placement);check(details,'Hide section',b.hidden,t=>b.hidden=t);const actions=el('div',undefined,'row-actions');actions.append(btn('Move up',()=>{if(i){[state.blocks[i-1],state.blocks[i]]=[b,state.blocks[i-1]];mark();renderBlocks();}}),btn('Move down',()=>{if(i<state.blocks.length-1){[state.blocks[i+1],state.blocks[i]]=[b,state.blocks[i+1]];mark();renderBlocks();}}),btn('Remove',()=>{if(confirm('Remove added section?')){state.blocks.splice(i,1);mark();renderBlocks();}},'danger'));details.append(actions);blockBody.append(details);}}
  renderBlocks();
  preview.append(el('p','Click text, images or sections in the preview to select them. The list also includes hidden/mobile elements.'));
  frame=el('iframe');frame.title='Website page preview';frame.src=encodeURI('/'+page)+'?ruach-editor=1';preview.append(frame);
  frame.onload=()=>{try{const win=frame.contentWindow;const c=win.RuachContent;if(!c)throw Error('Preview editor script not loaded');fields=c.describe();baseline={title:win.document.title,description:win.document.querySelector('meta[name=description]')?.content||'',favicon:win.document.querySelector('link[rel~=icon]')?.getAttribute('href')||''};seo.replaceChildren(el('summary','Page title and SEO'));input(seo,'Browser title',state.seo.title??baseline.title,t=>state.seo.title=t);input(seo,'Search description',state.seo.description??baseline.description,t=>state.seo.description=t,{multi:true});input(seo,'Favicon URL',state.seo.favicon??baseline.favicon,t=>state.seo.favicon=t,{upload:true});populate();renderBlocks();if(selected)edit(selected);
   c.apply(state);
   win.document.addEventListener('click',e=>{const n=e.target.closest?.('[data-rcontent]');e.preventDefault();e.stopImmediatePropagation();if(n){edit(n.dataset.rcontent);n.style.outline='2px solid #f97316';if(window.matchMedia('(max-width: 1279px)').matches){setEditorView('fields');props.scrollIntoView({block:'start'});}}},true);
   win.document.addEventListener('submit',e=>e.preventDefault(),true);
  }catch(e){msg('Preview unavailable: '+e.message);}};
 }
 function renderBlog(){
  const controls=el('div',undefined,'toolbar');controls.append(btn('+ New article',()=>{state.blogPosts.push({id:crypto.randomUUID(),title:'New article',category:'Insights',summary:'',body:'',image:'',active:false});mark();draw();holder.lastElementChild.open=true;holder.lastElementChild.scrollIntoView({block:'start'});},'primary'),btn('View live blog',()=>window.open('/blog.html','_blank','noopener')));root.append(controls);
  const totals=el('div',undefined,'blog-totals');const holder=el('div',undefined,'cms-blog');root.append(totals,holder);
  function draw(){holder.replaceChildren();const active=state.blogPosts.filter(p=>p.active).length;totals.textContent=state.blogPosts.length+' articles · '+active+' in rotation · '+(state.blogPosts.length-active)+' drafts';
  state.blogPosts.forEach((p,i)=>{const d=el('details',undefined,'panel blog-entry');d.open=false;
   const sum=el('summary');const cover=el('img');cover.alt='';cover.loading='lazy';try{const u=new URL(p.image||'/Ruach%20favicon.png',location.origin+'/');cover.src=['https:','http:'].includes(u.protocol)?u.href:'/Ruach%20favicon.png';}catch{cover.src='/Ruach%20favicon.png';}cover.onerror=()=>{cover.onerror=null;cover.src='/Ruach%20favicon.png';};
   const text=el('span',undefined,'blog-card-info');text.append(el('small',p.category||'Insights'),el('strong',p.title||'Untitled article'));const badge=el('span',p.active?'In rotation':'Draft','blog-pill'+(p.active?'':' off'));sum.append(cover,text,badge,el('span','⌄','blog-chevron'));d.append(sum);const grid=el('div',undefined,'cms-props');d.append(grid);
   input(grid,'Title',p.title,t=>p.title=t);input(grid,'Category',p.category,t=>p.category=t);input(grid,'Cover image URL',p.image,t=>p.image=t,{upload:true});input(grid,'Short description',p.summary,t=>p.summary=t,{multi:true});input(grid,'Full article',p.body,t=>p.body=t,{multi:true,rows:12});check(grid,'Include in automatic daily rotation',p.active,t=>p.active=t);
   const row=el('div',undefined,'row-actions');row.append(btn('Move up',()=>{if(i){[state.blogPosts[i-1],state.blogPosts[i]]=[p,state.blogPosts[i-1]];mark();draw();}}),btn('Move down',()=>{if(i<state.blogPosts.length-1){[state.blogPosts[i+1],state.blogPosts[i]]=[state.blogPosts[i],p];mark();draw();}}),btn('Delete article',()=>{if(confirm('Remove this article from the rotation and drafts?')){state.blogPosts.splice(i,1);mark();draw();}},'danger'));grid.append(row);holder.append(d);});}
  draw();
 }
 const toggle=$('menu-toggle'), drawer=$('cms-navigation'), backdrop=$('menu-backdrop'), closeButton=$('menu-close');
 const compact=window.matchMedia('(max-width: 1023px)');
 let drawerOpen=false;
 function openDrawer(){if(!compact.matches||$('workspace').hidden)return;drawerOpen=true;drawer.classList.add('is-open');backdrop.hidden=false;toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Close navigation');document.body.classList.add('drawer-open');closeButton.focus();}
 function closeDrawer(focus=true){if(!drawerOpen)return;drawerOpen=false;drawer.classList.remove('is-open');backdrop.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open navigation');document.body.classList.remove('drawer-open');if(focus&&compact.matches)toggle.focus();}
 toggle.onclick=()=>drawerOpen?closeDrawer():openDrawer();closeButton.onclick=()=>closeDrawer();backdrop.onclick=()=>closeDrawer();
 compact.addEventListener('change',()=>closeDrawer(false));
 document.addEventListener('keydown',e=>{if(!drawerOpen)return;if(e.key==='Escape'){e.preventDefault();closeDrawer();}else if(e.key==='Tab'){const focusable=[...drawer.querySelectorAll('button,a[href]')].filter(n=>!n.hidden);if(e.shiftKey&&document.activeElement===focusable[0]){e.preventDefault();focusable.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===focusable.at(-1)){e.preventDefault();focusable[0].focus();}}});
 for(const k of ['overview','portfolio','pages','blog','invoices','payments','reviews','account'])$('tab-'+k).onclick=()=>open(k);
 document.querySelectorAll('[data-module]').forEach(b=>b.onclick=()=>open(b.dataset.module));
 window.addEventListener('ruach-admin-ready',()=>{toggle.hidden=false;document.body.dataset.authenticated='true';});
 window.addEventListener('ruach-logged-out',()=>{seq++;window.RuachReviews.close();$('reviews-workspace').hidden=true;window.RuachPayments.close();$('payments-workspace').hidden=true;window.RuachInvoices.close();$('invoices-workspace').hidden=true;window.RuachAccount.close();$('account-workspace').hidden=true;mode='overview';state={};dirty=false;busy=false;closeDrawer(false);delete document.body.dataset.authenticated;toggle.hidden=true;root.replaceChildren();root.hidden=true;$('overview-workspace').hidden=false;$('portfolio-workspace').hidden=true;for(const k of ['overview','portfolio','pages','blog','invoices','payments','reviews','account']){const tab=$('tab-'+k);if(k==='overview')tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');}});
 document.addEventListener('DOMContentLoaded',()=>{const theme=document.querySelector('.ruach-theme-toggle');if(theme)$('theme-slot').append(theme);});
 window.addEventListener('beforeunload',e=>{if(dirty||window.RuachInvoices.isDirty()||window.RuachPayments.isDirty()){e.preventDefault();e.returnValue='';}});
})();
