/* One document and one fullscreen stage, with isolated scene styles. No frame or navigation handoff. */
(() => {
 const game=()=>document.querySelector('#game');
 let active='prologue',dispose=null,serial=0;
 const templates=new Map();
 const read=async path=>{if(!templates.has(path))templates.set(path,fetch(path).then(r=>{if(!r.ok)throw Error(path);return r.text();}));return templates.get(path);};
 async function enter(route){
  if(!['prologue','chapters','act3','act4','finale'].includes(route))return;
  const progress=Journey.read();if(['act3','act4','finale'].includes(route)&&!progress.marks.includes('lane'))route='chapters';else if(['act4','finale'].includes(route)&&!progress.marks.includes('kitchen'))route='act3';else if(route==='finale'&&!progress.demoComplete)route='act4';
  const token=++serial;
  if(route==='prologue'){
   dispose?.();dispose=null;active='prologue';game().dataset.view='prologue';
   document.querySelector('#act-world')?.remove();
   for(const el of game().children){el.inert=false;el.style.removeProperty('visibility');}
   history.replaceState(null,'',location.pathname);
   await ChanganGame.cover();return;
  }
  const file=route.startsWith('act')?'acts/'+route+'/scene.html':route==='chapters'?'chapters/scene.html':'finale/scene.html';
  let html;
  try{html=await read(file);}catch{
   templates.delete(file);
   const toast=document.querySelector('#toast');toast.textContent='这一页暂未展开，请检查本地文件后重试。';toast.classList.add('show');return;
  }
  if(token!==serial)return;
  const host=document.createElement('div');host.id='act-world';host.className='arriving';host.tabIndex=-1;
  const scope=host.attachShadow({mode:'open'});
  const css=route.startsWith('act')?['acts/base.css','acts/act3.css',...(route==='act4'?['acts/act4.css']:[]),'acts/integrated.css']:route==='chapters'?['chapters/demo.css']:['game.css','finale/finale.css'];
  css.push('soundcards.css');
  const ready=css.map(href=>new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.onload=resolve;link.onerror=reject;scope.append(link);}));
  const body=document.createElement('div');body.style.cssText='height:100%;width:100%';body.innerHTML=html;scope.append(body);
  if(route==='finale'){const style=document.createElement('style');style.textContent=':host{display:block;color:#e6ded0;font:400 16px FinaleSong,ChanganXiangcui,serif}#finale{height:100dvh}';scope.append(style);}
  game().append(host);
  try{await Promise.all(ready);}catch{host.remove();return;}
  if(token!==serial){host.remove();return;}
  const fromJourney=active==='act4'&&route==='finale';
  dispose?.();document.querySelectorAll('#act-world').forEach(el=>{if(el!==host)el.remove();});
  ChanganGame.suspend();active=route;game().dataset.view=route;
  for(const el of game().children)if(el!==host&&!el.hasAttribute('data-roadshow-return')){el.inert=true;el.style.visibility='hidden';}
  Journey.checkpoint(route);history.replaceState(null,'','#'+route);
  dispose=route==='act3'?mountAct3(scope):route==='act4'?mountAct4(scope):route==='chapters'?mountChapters(scope):mountFinale(scope,{fromJourney});
  await new Promise(requestAnimationFrame);
  host.classList.remove('arriving');
  const focus=scope.querySelector('h1,h2');if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}
 }
 window.GameViews={get active(){return active;},enter,
  fullscreen:()=>document.fullscreenElement?document.exitFullscreen():game().requestFullscreen(),
  restore(){const route=location.hash.slice(1);if(['chapters','act3','act4','finale'].includes(route))enter(route);}
 };
 // Fetch text only; audio starts after the player's interaction.
 read('chapters/scene.html').catch(()=>{});read('finale/scene.html').catch(()=>{});
})();
