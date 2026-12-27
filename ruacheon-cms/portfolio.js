window.RuachPortfolio = (() => {
  function safeURL(value) {
    if (!value) return '';
    try { const u=new URL(value,location.origin+'/'); return ['https:','http:'].includes(u.protocol) ? u.href : ''; } catch {return '';}
  }
  async function load(category) {
    const grid=document.querySelector('.portfolio-grid');
    if (!grid || !window.RuachAPI?.configured) return;
    const template=grid.querySelector('.portfolio-item');
    if (!template) return;
    try {
      const projects=await RuachAPI.request('/rest/v1/ruach_projects?select=*&published=eq.true&category=eq.'+category+'&order=sort_order.asc,id.asc',{signal:AbortSignal.timeout(4500)});
      if(!Array.isArray(projects)) throw Error('Invalid portfolio response');
      const fragment=document.createDocumentFragment();
      const groups=new Map();
      for(const project of projects) {const group=project.group_name || ''; if(!groups.has(group)) groups.set(group,[]);groups.get(group).push(project);}
      for(const [group,items] of groups) {
        if(group) {const title=document.createElement('h2');title.className='ruach-group-title';title.textContent=group;fragment.append(title);}
        for(const p of items) {
          const card=template.cloneNode(true);
          const media=safeURL(p.media_url);
          card.dataset.full=safeURL(p.preview_url)||media;
          card.dataset.title=p.title;
          card.dataset.url=safeURL(p.live_url)||'#';
          card.querySelector('h3').textContent=p.title;
          card.querySelector('p').textContent=p.description||'';
          const img=card.querySelector('img');
          if(img){img.src=media;img.alt=p.alt_text||p.title;}
          const video=card.querySelector('video');
          if(video){video.poster=safeURL(p.poster_url);video.querySelector('source').src=media;}
          fragment.append(card);
        }
      }
      // Keep original source HTML as an offline/configuration fallback.
      grid.replaceChildren(fragment);
      if(!projects.length){const text=document.createElement('p');text.textContent='No projects published yet.';grid.append(text);}
    } catch(err) {
      console.warn('Ruacheon portfolio unavailable.',err);
      const message=document.createElement('p');message.textContent='The portfolio is temporarily unavailable. Please try again shortly.';
      grid.replaceChildren(message);
    }
  }
  return {load};
})();
