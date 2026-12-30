(() => {
 'use strict';
 const COUNT=12;
 function valid(n){return Number.isInteger(n)&&n>=1&&n<=COUNT;}
 function fallback(seed){let hash=2166136261;for(const c of String(seed||'')){hash=Math.imul(hash^c.codePointAt(0),16777619);}return (hash>>>0)%COUNT+1;}
 function image(n,seed,cls='vr-avatar'){
  const img=document.createElement('img');img.className=cls;img.src='/ruacheon-cms/avatars/avatar-'+(valid(n)?n:fallback(seed))+'.png';img.alt='';img.width=48;img.height=48;img.decoding='async';return img;
 }
 function mount(root){
  if(!root)return ()=>null;
  let selected=null;
  const grid=document.createElement('div');grid.className='vr-avatar-options';
  const buttons=[];
  function choose(n){selected=n;for(const [value,button] of buttons)button.setAttribute('aria-pressed',String(n===value));}
  for(const n of [null,...Array.from({length:COUNT},(_,i)=>i+1)]){
   const b=document.createElement('button');b.type='button';b.className='vr-avatar-choice';b.setAttribute('aria-label',n===null?'Choose a random avatar':'Choose illustration '+n);
   if(n===null){b.classList.add('vr-avatar-auto');b.textContent='Auto';}else b.append(image(n,''));
   b.onclick=()=>choose(n);buttons.push([n,b]);grid.append(b);
  }
  root.append(grid);choose(null);return ()=>selected;
 }
 window.RuachReviewAvatars={image,mount};
})();
