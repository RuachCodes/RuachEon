(() => {
  const root=document.documentElement;
  let mode='dark';
  try{ mode=localStorage.getItem('ruacheon-theme')==='light'?'light':'dark'; }catch{}
  root.dataset.ruachTheme=mode;
  document.addEventListener('DOMContentLoaded',()=>{
    const button=document.createElement('button');button.type='button';button.className='ruach-theme-toggle';
    function render(){button.textContent=mode==='dark'?'☀ Light':'☾ Dark';button.setAttribute('aria-label','Switch to '+(mode==='dark'?'light':'dark')+' mode');root.dataset.ruachTheme=mode;}
    button.addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem('ruacheon-theme',mode)}catch{}render();});
    render();document.body.append(button);
  });
})();
