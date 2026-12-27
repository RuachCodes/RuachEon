(() => {
  const $=id=>document.getElementById(id);
  const form=$('project-form'), login=$('login-form'), api=window.RuachAPI;
  const names={web:'Web design',graphics:'Graphics & logos',email:'Email marketing',video:'Video editing'};
  let token='', records=[], editing=null, uploading=0;
  const notice=(text, target='notice')=>{$(target).textContent=text;};
  const field=name=>form.elements.namedItem(name);
  const button=(title,action,klass='')=>{const b=document.createElement('button');b.type='button';b.textContent=title;b.className=klass;b.onclick=action;return b;};
  const cell=(row,text)=>{const c=row.insertCell();c.textContent=text;return c;};
  const safeURL=value=>{if(!value)return '';try{const url=new URL(value,location.origin+'/');return ['http:','https:'].includes(url.protocol)?url.href:'';}catch{return '';}};
  const auth=(path,opts={})=>api.request(path,{...opts,token});
  window.RuachAdmin={request:auth};
  function loggedOut(){token='';sessionStorage.removeItem('ruach_session');$('workspace').hidden=true;$('logout').hidden=true;$('login-panel').hidden=false;records=[];window.dispatchEvent(new Event('ruach-logged-out'));}
  async function verify(){const admins=await auth('/rest/v1/ruach_admins?select=user_id');if(!Array.isArray(admins)||admins.length!==1)throw Error('This account is not authorised to manage Ruacheon.');}
  async function enter(){await verify();$('login-panel').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;await refresh();window.dispatchEvent(new Event('ruach-admin-ready'));}
  login.addEventListener('submit',async e=>{e.preventDefault();const btn=login.querySelector('button');btn.disabled=true;notice('Signing in…');try{const data=await api.request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:$('email').value,password:$('password').value}});token=data.access_token;if(!token)throw Error('Sign in failed');await enter();sessionStorage.setItem('ruach_session',token);login.reset();notice('');}catch(err){loggedOut();notice(err.message);}finally{btn.disabled=false;}});
  $('logout').onclick=async()=>{try{await auth('/auth/v1/logout',{method:'POST'});}catch{}loggedOut();notice('Signed out.');};
  async function refresh(){records=await auth('/rest/v1/ruach_projects?select=*&order=sort_order.asc,id.asc');if(!Array.isArray(records))throw Error('Unable to load projects');render();}
  function render(){
    const cat=$('category-filter').value, query=$('search').value.trim().toLowerCase(), group=$('group-filter').value;
    const categories=records.filter(p=>!cat||p.category===cat);
    const groups=[...new Set(categories.map(p=>p.group_name).filter(Boolean))].sort();
    $('group-filter').replaceChildren(new Option('All groups',''),...groups.map(g=>new Option(g,g)));
    if(groups.includes(group))$('group-filter').value=group;
    const activeGroup=$('group-filter').value;
    $('stats').replaceChildren(...Object.entries(names).map(([key,label])=>{const box=document.createElement('div');box.className='stat';const text=document.createElement('small');text.textContent=label;const value=document.createElement('strong');value.textContent=records.filter(p=>p.category===key).length;box.append(text,value);return box;}));
    const items=categories.filter(p=>(!activeGroup||p.group_name===activeGroup)&&(!query||[p.title,p.description,p.group_name].join(' ').toLowerCase().includes(query)));
    const tbody=$('projects');tbody.replaceChildren();
    for(const p of items){
      const row=tbody.insertRow();const project=cell(row,'');const wrapper=document.createElement('div');wrapper.className='project';
      const image=safeURL(p.category==='video'?p.poster_url:p.media_url);
      if(image){const img=document.createElement('img');img.src=image;img.alt='';wrapper.append(img);}
      const name=document.createElement('span');name.textContent=p.title;wrapper.append(name);project.append(wrapper);
      cell(row,names[p.category]+' / '+(p.group_name||'Ungrouped'));cell(row,p.sort_order);const status=cell(row,p.published?'Published':'Hidden');status.className='status'+(p.published?'':' off');
      const actions=cell(row,'');const wrap=document.createElement('div');wrap.className='row-actions';wrap.append(button('Edit',()=>openEditor(p)),button(p.published?'Hide':'Publish',()=>change(p,{published:!p.published})),button('Delete',()=>remove(p),'danger'));actions.append(wrap);
    }
    $('empty').hidden=items.length!==0;
  }
  async function change(p,body){try{await auth('/rest/v1/ruach_projects?id=eq.'+encodeURIComponent(p.id),{method:'PATCH',body,headers:{Prefer:'return=representation'}});await refresh();notice('Project updated.');}catch(err){notice(err.message);}}
  async function remove(p){if(!confirm('Remove “'+p.title+'” from the website? The original website files and uploaded media will not be deleted.'))return;try{await auth('/rest/v1/ruach_projects?id=eq.'+encodeURIComponent(p.id),{method:'DELETE'});await refresh();notice('Project removed.');}catch(err){notice(err.message);}}
  function openEditor(p){
    editing=p||null;form.reset();notice('','form-message');$('editor-heading').textContent=p?'Edit project':'Add project';
    if(p){for(const key of ['title','category','group_name','sort_order','description','media_url','preview_url','poster_url','alt_text','live_url'])field(key).value=p[key]??'';field('published').checked=p.published;}
    else{field('category').value=$('category-filter').value||'web';field('sort_order').value=Math.max(0,...records.filter(x=>x.category===field('category').value).map(x=>x.sort_order))+1;}
    $('groups').replaceChildren(...[...new Set(records.map(p=>p.group_name).filter(Boolean))].map(g=>new Option(g,g)));$('editor').showModal();
  }
  function closeEditor(){if(uploading)return; $('editor').close();editing=null;}
  $('new').onclick=()=>openEditor();$('close-editor').onclick=closeEditor;$('cancel-editor').onclick=closeEditor;
  $('editor').addEventListener('cancel',e=>{if(uploading)e.preventDefault();});
  for(const id of ['category-filter','group-filter','search'])$(id).addEventListener(id==='search'?'input':'change',render);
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
