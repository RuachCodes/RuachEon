(() => {
  const $=id=>document.getElementById(id);
  const form=$('project-form'), login=$('login-form'), api=window.RuachAPI;
  const names={web:'Web design',graphics:'Graphics & logos',email:'Email marketing',video:'Video editing'};
  let token='', records=[], editing=null, uploading=0, currentPage=1;
  const pageSize=12;
  const notice=(text, target='notice')=>{$(target).textContent=text;};
  const field=name=>form.elements.namedItem(name);
  const button=(title,action,klass='')=>{const b=document.createElement('button');b.type='button';b.textContent=title;b.className=klass;b.onclick=action;return b;};
  const safeURL=value=>{if(!value)return '';try{const url=new URL(value,location.origin+'/');return ['http:','https:'].includes(url.protocol)?url.href:'';}catch{return '';}};
  const auth=(path,opts={})=>api.request(path,{...opts,token});
  window.RuachAdmin={request:auth};
  function loggedOut(){token='';sessionStorage.removeItem('ruach_session');$('workspace').hidden=true;$('logout').hidden=true;$('login-panel').hidden=false;records=[];window.dispatchEvent(new Event('ruach-logged-out'));}
  async function verify(){const admins=await auth('/rest/v1/ruach_admins?select=user_id');if(!Array.isArray(admins)||admins.length!==1)throw Error('This account is not authorised to manage Ruacheon.');}
  async function enter(){await verify();$('login-panel').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;await refresh();window.dispatchEvent(new Event('ruach-admin-ready'));}
  login.addEventListener('submit',async e=>{e.preventDefault();const btn=login.querySelector('button');btn.disabled=true;notice('Signing in…');try{const identifier=$('email').value.trim(),password=$('password').value;let data;if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)){data=await api.request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:identifier,password}});}else{const response=await fetch('/api/admin-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:identifier,password}),cache:'no-store'});try{data=await response.json();}catch{throw Error('Username sign-in is not available yet. Use your email address.');}if(!response.ok)throw Error(data.error||'Sign in failed.');}token=data.access_token;if(!token)throw Error('Sign in failed');await enter();sessionStorage.setItem('ruach_session',token);login.reset();notice('');}catch(err){loggedOut();notice(err.message);}finally{btn.disabled=false;}});
  $('logout').onclick=async()=>{try{await auth('/auth/v1/logout',{method:'POST'});}catch{}loggedOut();notice('Signed out.');};
  async function refresh(){records=await auth('/rest/v1/ruach_projects?select=*&order=sort_order.asc,id.asc');if(!Array.isArray(records))throw Error('Unable to load projects');render();}
  function make(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  function metric(label,value,icon,sub){const box=make('div',undefined,'stat');const head=make('div',undefined,'stat-top');head.append(make('span',label),make('span',icon,'stat-icon'));box.append(head,make('strong',value));if(sub)box.append(make('small',sub));return box;}
  function render(){
    const cat=$('category-filter').value, query=$('search').value.trim().toLowerCase(), group=$('group-filter').value, visibility=$('visibility-filter').value;
    const categories=records.filter(p=>!cat||p.category===cat);
    const groups=[...new Set(categories.map(p=>p.group_name).filter(Boolean))].sort();
    $('group-filter').replaceChildren(new Option('All groups',''),...groups.map(g=>new Option(g,g)));
    if(groups.includes(group))$('group-filter').value=group;
    const activeGroup=$('group-filter').value;
    const symbols={web:'▣',graphics:'◇',email:'✉',video:'▷'};
    const categoryMetrics=()=>Object.entries(names).map(([key,label])=>metric(label,records.filter(p=>p.category===key).length,symbols[key]));
    $('stats').replaceChildren(...categoryMetrics());
    $('overview-categories').replaceChildren(...categoryMetrics());
    const published=records.filter(p=>p.published).length;
    $('overview-stats').replaceChildren(metric('Total projects',records.length,'▤','All portfolio categories'),metric('Published',published,'●','Visible on the website'),metric('Hidden',records.length-published,'○','Not visible to visitors'),metric('Groups',new Set(records.filter(p=>p.group_name).map(p=>p.category+'|'+p.group_name)).size,'◇','Across all categories'));
    const items=categories.filter(p=>(!activeGroup||p.group_name===activeGroup)&&(!query||[p.title,p.description,p.group_name].join(' ').toLowerCase().includes(query))&&(!visibility||(visibility==='published'?p.published:!p.published)));
    const pageCount=Math.max(1,Math.ceil(items.length/pageSize));currentPage=Math.min(Math.max(1,currentPage),pageCount);
    const offset=(currentPage-1)*pageSize;
    const grid=$('projects');grid.replaceChildren();
    for(const p of items.slice(offset,offset+pageSize)){
      const card=make('article',undefined,'project-card');
      const media=make('div',undefined,'project-media');const image=safeURL(p.category==='video'?p.poster_url:p.media_url);
      const img=make('img');img.src=image||'/Ruach%20favicon.png';img.alt=p.alt_text||p.title||'';img.loading='lazy';img.onerror=()=>{img.onerror=null;img.src='/Ruach%20favicon.png';};media.append(img);
      if(p.category==='video')media.append(make('span','▷ Video','media-tag'));
      const status=make('span',p.published?'Published':'Hidden','status-pill'+(p.published?'':' off'));media.append(status);
      const body=make('div',undefined,'project-body');
      body.append(make('span',names[p.category]||p.category,'category-label'),make('h3',p.title||'Untitled'));
      const description=make('p',p.description||'No description','project-description');body.append(description);
      const meta=make('div',undefined,'project-meta');meta.append(make('span',p.group_name||'Ungrouped'),make('span','Order '+p.sort_order));body.append(meta);
      const actions=make('div',undefined,'project-actions');actions.append(button('Edit',()=>openEditor(p),'primary'),button(p.published?'Hide':'Publish',()=>change(p,{published:!p.published})),button('Delete',()=>remove(p),'danger'));body.append(actions);card.append(media,body);grid.append(card);
    }
    $('empty').hidden=items.length!==0;
    $('project-count').textContent=items.length?'Showing '+(offset+1)+'–'+Math.min(offset+pageSize,items.length)+' of '+items.length:'0 projects';
    $('pagination').hidden=pageCount<=1;
    $('page-number').textContent='Page '+currentPage+' of '+pageCount;
    $('prev-page').disabled=currentPage<=1;$('next-page').disabled=currentPage>=pageCount;
  }
  $('prev-page').onclick=()=>{currentPage--;render();$('project-count').scrollIntoView({block:'nearest'});};
  $('next-page').onclick=()=>{currentPage++;render();$('project-count').scrollIntoView({block:'nearest'});};
  async function change(p,body){try{await auth('/rest/v1/ruach_projects?id=eq.'+encodeURIComponent(p.id),{method:'PATCH',body,headers:{Prefer:'return=representation'}});await refresh();notice('Project updated.');}catch(err){notice(err.message);}}
  async function remove(p){if(!confirm('Remove “'+p.title+'” from the website? The original website files and uploaded media will not be deleted.'))return;try{await auth('/rest/v1/ruach_projects?id=eq.'+encodeURIComponent(p.id),{method:'DELETE'});await refresh();notice('Project removed.');}catch(err){notice(err.message);}}
  function openEditor(p){
    editing=p||null;form.reset();notice('','form-message');$('editor-heading').textContent=p?'Edit project':'Add project';
    if(p){for(const key of ['title','category','group_name','sort_order','description','media_url','preview_url','poster_url','alt_text','live_url'])field(key).value=p[key]??'';field('published').checked=p.published;}
    else{field('category').value=$('category-filter').value||'web';field('sort_order').value=Math.max(0,...records.filter(x=>x.category===field('category').value).map(x=>x.sort_order))+1;}
    $('groups').replaceChildren(...[...new Set(records.map(p=>p.group_name).filter(Boolean))].map(g=>new Option(g,g)));$('editor').showModal();
  }
  function closeEditor(){if(uploading)return; $('editor').close();editing=null;}
  $('new').onclick=()=>openEditor();$('overview-new').onclick=()=>openEditor();$('close-editor').onclick=closeEditor;$('cancel-editor').onclick=closeEditor;
  $('editor').addEventListener('cancel',e=>{if(uploading)e.preventDefault();});
  for(const id of ['category-filter','group-filter','visibility-filter','search'])$(id).addEventListener(id==='search'?'input':'change',()=>{currentPage=1;render();});
  $('reload').onclick=()=>refresh().catch(err=>notice(err.message));
  async function upload(input,target,allowed){
    const file=input.files[0];if(!file)return;
    if(!allowed.includes(file.type)){notice('Please select a supported media format.','form-message');return;}
    if(file.size>50*1024*1024){notice('For media above 50 MB, use a hosted direct URL.','form-message');return;}
    const ext={ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4'}[file.type];
    const path=crypto.randomUUID()+'.'+ext;
    uploading++;$('save').disabled=true;notice('Uploading media…','form-message');
    try{await auth('/storage/v1/object/ruacheon-media/'+path,{method:'POST',body:file,headers:{'Content-Type':file.type,'x-upsert':'false'}});field(target).value=api.base+'/storage/v1/object/public/ruacheon-media/'+path;notice('Upload complete. Save project to publish.','form-message');}
    catch(err){notice('Upload failed: '+err.message,'form-message');}finally{uploading--;$('save').disabled=uploading>0;input.value='';}
  }
  $('media-upload').onchange=e=>upload(e.target,'media_url',field('category').value==='video'?['video/mp4']:['image/jpeg','image/png','image/webp','image/gif']);
  $('poster-upload').onchange=e=>upload(e.target,'poster_url',['image/jpeg','image/png','image/webp','image/gif']);
  form.onsubmit=async e=>{
    e.preventDefault();if(uploading)return;
    const body={id:editing?.id||crypto.randomUUID()};
    for(const key of ['title','category','group_name','description','media_url','preview_url','poster_url','alt_text','live_url'])body[key]=field(key).value.trim();
    body.sort_order=Number(field('sort_order').value);body.published=field('published').checked;
    if(!body.title||!body.media_url||Object.entries(body).some(([k,v])=>k.endsWith('_url')&&v&&!safeURL(v))){notice('Enter a title and valid media/link URLs.','form-message');return;}
    $('save').disabled=true;try{if(editing){const {id,...update}=body;await auth('/rest/v1/ruach_projects?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:update,headers:{Prefer:'return=representation'}});}else{await auth('/rest/v1/ruach_projects',{method:'POST',body,headers:{Prefer:'return=representation'}});}await refresh();closeEditor();notice('Project saved. The website will reflect your changes.');}catch(err){notice(err.message,'form-message');}finally{$('save').disabled=false;}
  };
  if(!api.configured){notice('Setup required: connect the Supabase project using the included guide.');login.querySelector('button').disabled=true;return;}
  token=sessionStorage.getItem('ruach_session')||'';
  if(token)enter().catch(err=>{loggedOut();notice(err.message+' Please sign in again.');});
})();
