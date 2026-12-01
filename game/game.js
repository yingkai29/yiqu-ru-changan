(() => {
 'use strict';
 const C=window.CHANGAN,$=s=>document.querySelector(s),game=$('#game'),ui=$('#scene-ui'),film=$('#film'),hold=$('#film-hold'),world=$('#scroll-world'),caption=$('#film-caption'),loading=$('#loading'),menu=$('#menu');
 const audio=new ChanganAudio(),reduce=matchMedia('(prefers-reduced-motion: reduce)'),wait=ms=>new Promise(r=>setTimeout(r,reduce.matches?Math.min(ms,60):ms));
 let state='cover',line=0,choice=null,busy=false,epoch=0,typeTimer=null,typing=false,fullText='',typedNode=null,lastAdvance=0,bgIndex=0,currentBg=C.media.cover,videoTimer=0,stallTimer=0,menuWasPlaying=false,hiddenWasPlaying=false,saved=null,toastTimer=0;
 let progress={version:1,scene:'cover',line:0,choice:null,accepted:false,firstMarkActivated:false,chapterEntryReady:false};
 const stable=new Set(['interrupt','keeper','scroll-ready','dialogue','choice','response','scroll','chapter']);
 const art=(id,cls='')=>`<img class="${cls}" src="assets/ui/${id}.svg" alt="">`;
 function ribbon(text,action,{outline=false,primary=false}={}){const k=outline?'choice':'primary';return `<button class="ribbon ${outline?'outline':''}" data-action="${action}" data-kind="${k}" ${primary?'data-primary="true"':''}><span class="skin" aria-hidden="true">${['left','center','right'].map(p=>art(`${k}-default-${p}`)).join('')}</span>${art('rail-action-joint','joint')}<span class="label ${text.length>9?'long':''}">${text}</span></button>`;}
 const rail=()=>art('narrative-rail-long','narrative-rail');
 const story=(title,text,extra='')=>`${rail()}<section class="story ${extra}" tabindex="-1"><h2>${title}</h2><p>${text}</p></section>`;
 const actions=html=>`<div class="actions">${html}</div>`;
 function announce(text){$('#announcement').textContent=text;}
 function toast(text){clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000);}
 function readSave(){try{const v=JSON.parse(localStorage.getItem(C.saveKey));if(v?.version===1&&stable.has(v.scene)&&Number.isInteger(v.line)&&v.line>=0&&v.line<C.dialogue.length&&[null,'accept','ask'].includes(v.choice))return v;}catch{}return null;}
 function persist(){
  if(!stable.has(state))return;
  progress={...progress,scene:state,line,choice,updatedAt:new Date().toISOString()};
  saved={...progress};try{localStorage.setItem(C.saveKey,JSON.stringify(progress));}catch{}
 }
 function setState(next){state=next;game.dataset.scene=next;document.title=`一曲入长安 · ${next==='chapter'?'序章终':'序章'}`;}
 function lock(value){busy=value;game.classList.toggle('busy',value);game.setAttribute('aria-busy',String(value));}
 function clearType(){clearInterval(typeTimer);typeTimer=null;typing=false;typedNode=null;}
 function type(text,node){
  clearType();fullText=text;typedNode=node;node.setAttribute('aria-label',text);const span=document.createElement('span');span.setAttribute('aria-hidden','true');node.replaceChildren(span);
  announce(text);let chars=Array.from(text),i=0;
  if(reduce.matches){span.textContent=text;return;}
  typing=true;typeTimer=setInterval(()=>{if(document.hidden||menu.open)return;span.textContent=chars.slice(0,++i).join('');if(i>=chars.length){clearInterval(typeTimer);typeTimer=null;typing=false;}},C.motion.character);
 }
 function completeType(){if(typedNode)typedNode.firstChild.textContent=fullText;clearInterval(typeTimer);typeTimer=null;typing=false;}
 function focusScene(){const target=ui.querySelector('[tabindex="-1"]')||ui.querySelector('[data-primary]');target?.focus({preventScroll:true});}
 function skin(button,visual){if(!button.matches('.ribbon'))return;button.dataset.visual=visual;button.querySelectorAll('.skin img').forEach((im,i)=>im.src=`assets/ui/${button.dataset.kind}-${visual}-${['left','center','right'][i]}.svg`);}
 function bind(root=ui){
  root.querySelectorAll('button').forEach(b=>{
   b.addEventListener('pointerenter',()=>{if(!b.disabled){skin(b,'hover');audio.play('hover',.22);}});
   b.addEventListener('pointerleave',()=>skin(b,b.disabled?'disabled':document.activeElement===b?'focus':'default'));
   b.addEventListener('focus',()=>skin(b,'focus'));b.addEventListener('blur',()=>skin(b,'default'));
   b.addEventListener('pointerdown',()=>{if(!b.disabled)skin(b,'pressed');});b.addEventListener('pointerup',()=>skin(b,'hover'));
   b.addEventListener('click',event=>{event.stopPropagation();if(b.disabled||busy)return;dispatch(b.dataset.action);});
  });
 }
 async function backdrop(src){
  if(currentBg===src)return;
  const next=$(`#bg-${bgIndex?'a':'b'}`),old=$(`#bg-${bgIndex?'b':'a'}`);next.src=src;
  try{await next.decode();}catch{toast('画面暂未载入，正在保留上一幕。');return;}
  next.classList.add('active');old.classList.remove('active');bgIndex=1-bgIndex;currentBg=src;
 }
 async function transition(next,{background,keepWorld=false}={}){
  if(busy)return false;lock(true);const token=++epoch;clearType();ui.classList.add('leaving');audio.play('advance',.55);
  await wait(C.motion.ui);if(token!==epoch)return false;
  if(background)await backdrop(background);
  setState(next);game.classList.remove('prompt-visible');film.classList.remove('visible');hold.classList.remove('visible');caption.classList.remove('show');
  if(!keepWorld)world.classList.remove('visible');
  await wait(background?500:80);if(token!==epoch)return false;
  render();ui.classList.remove('leaving');lock(false);focusScene();persist();return true;
 }
 function marks(ghost=false){return `<div class="marks ${ghost?'ghost-marks':''}" aria-label="四道残缺声纹">${[1,2,3,4].map(n=>`<button class="mark ${!ghost&&n===1?'available':''}" data-action="activate" ${ghost||n!==1?'disabled tabindex="-1"':''} aria-label="${n===1?'第一道声纹，触碰循声入谱':`第${n}道声纹，尚未回应`}" ${!ghost&&n===1?'data-primary="true"':''}>${art(`soundmark-0${n}-${!ghost&&n===1?'available':'dormant'}`)}</button>`).join('')}</div>`;}
 function render(){
  clearType();ui.className='';
  switch(state){
   case 'cover':
    ui.innerHTML=`<div class="cover-shade"></div><h1 class="sr-only">一曲入长安</h1><p class="cover-tagline">寻四方之声，续一卷未完之谱</p><div class="actions cover-actions">${ribbon('进入长安','start',{primary:true})}${saved||Journey.read().route!=='prologue'?'<button class="text-action" data-action="resume">续上回 · 继续旅程</button>':''}</div><p class="cover-note">戴上耳机，听见长安。<span class="desktop-key">　点击 / Enter 推进</span></p>`;break;
   case 'interrupt':
    ui.innerHTML=interruptMarkup();ui.querySelector('.actions').classList.add('awaiting');break;
   case 'keeper':
    ui.innerHTML=story('宴阁一隅，有人仍在等。','老人垂目，望向案上的一卷古谱。<br>那未尽的乐声，似乎与它有关。')+actions(ribbon('走近声谱','approach',{primary:true}));break;
   case 'scroll-ready':
    ui.innerHTML=story('一卷未完的声谱','古卷静卧案头。<br>轻轻展开，听一听它的回响。')+actions(ribbon('展开声谱','unroll',{primary:true}));break;
   case 'dialogue':
    ui.innerHTML=`${rail()}${marks(true)}<section class="story dialogue-hit" tabindex="-1"><h2>守谱人的委托</h2><p id="spoken"></p><button class="continue-cue" data-action="next" data-primary="true">点击继续 ${art('continue-cue')}<span class="line-count">${String(line+1).padStart(2,'0')} / 05</span></button></section><p class="dialogue-hint">字句未尽时点击，可立即读完。</p>`;
    ui.querySelector('.dialogue-hit').addEventListener('click',()=>{if(!busy)advance();});type(C.dialogue[line],$('#spoken'));break;
   case 'choice':
    ui.innerHTML=marks(true)+story('守谱人的委托','你可愿替我走这一趟？')+actions(ribbon('接过声谱','accept',{outline:true})+ribbon('这四声，该往哪里寻？','ask',{outline:true}));announce('请选择：接过声谱，或，这四声，该往哪里寻？');break;
   case 'response':
    ui.innerHTML=`${rail()}${marks(true)}<section class="story" tabindex="-1"><div class="speaker">守谱人</div><p id="spoken"></p></section>`+actions(ribbon('循声入谱','follow',{primary:true}));type(C.responses[choice||'accept'],$('#spoken'));break;
   case 'scroll':
    ui.innerHTML=marks()+`<section class="scroll-intro" tabindex="-1"><h2>循声入谱</h2><p>四道声纹，四段尚未寻回的声音。<br>最前面那一道，似乎正在回应你。</p><small>触碰微微颤动的声纹。</small></section>`;announce('触碰第一道声纹，循声入谱。');break;
   case 'chapter':Journey.go('chapters');return;
  }
  bind();
 }
 function interruptMarkup(){return story('乐声，又停在了这里。','曲调分明还在，往下却再也接不上。')+actions(ribbon('循迹查看','investigate',{primary:true}));}
 function earlyPrompt(){if(game.classList.contains('prompt-visible')||state!=='video')return;game.classList.add('prompt-visible');ui.innerHTML=interruptMarkup();ui.className='premature prompt-enter';ui.querySelector('button').disabled=true;}
 function tickVideo(){
  if(state!=='video')return;
  const c=C.media.subtitles.find(c=>film.currentTime>=c.from&&film.currentTime<c.to);
  if(c){if(caption.textContent!==c.text)caption.textContent=c.text;caption.classList.add('show');}else caption.classList.remove('show');
  if(Number.isFinite(film.duration)&&film.currentTime>=film.duration-C.media.promptLeadSeconds)earlyPrompt();
  videoTimer=requestAnimationFrame(tickVideo);
 }
 function armStall(){clearTimeout(stallTimer);stallTimer=setTimeout(()=>{if(state==='video'&&!film.ended){loading.hidden=true;videoRecovery('影片载入较慢。可以重试，也可以循静帧继续。');}},14000);}
 function videoRecovery(message){
  if(state!=='video')return;film.pause();cancelAnimationFrame(videoTimer);loading.hidden=true;game.classList.add('prompt-visible');ui.className='';
  ui.innerHTML=story('稍候，灯火仍在。',message)+actions(ribbon('继续播放','retry-video',{primary:true})+ribbon('循静帧继续','skip-error',{outline:true}));bind();announce(message);
 }
 function startVideo(){
  if(busy)return;audio.unlock();audio.preload();audio.room(false);Journey.reset();audio.play('click',.7);lock(true);clearType();epoch++;
  saved=readSave();line=0;choice=null;progress={version:1,scene:'cover',line:0,choice:null,accepted:false,firstMarkActivated:false,chapterEntryReady:false};
  setState('video');world.classList.remove('visible','open','journey');game.classList.remove('prompt-visible','activating');hold.classList.remove('visible');ui.classList.add('leaving');
  film.currentTime=0;film.muted=audio.muted;film.volume=1;film.classList.add('visible');
  // play() stays inside the player's gesture; never replace or trim the source audio.
  film.play().catch(()=>videoRecovery('点击继续播放，开启这一场夜宴。'));
  setTimeout(()=>{if(state==='video'&&!game.classList.contains('prompt-visible')){ui.innerHTML='';ui.className='';}lock(false);},350);
  setTimeout(()=>{if(state==='video'&&film.readyState<3)loading.hidden=false;},800);armStall();cancelAnimationFrame(videoTimer);tickVideo();
 }
 function endVideo(fallback=false){
  if(state!=='video')return;clearTimeout(stallTimer);cancelAnimationFrame(videoTimer);film.pause();loading.hidden=true;caption.classList.remove('show');
  if(!fallback&&film.videoWidth){hold.width=film.videoWidth;hold.height=film.videoHeight;try{hold.getContext('2d').drawImage(film,0,0);hold.classList.add('visible');}catch{backdrop(C.media.filmEnd);}}
  else{backdrop(C.media.filmEnd);film.classList.remove('visible');}
  setState('interrupt');game.classList.remove('prompt-visible');lock(false);render();focusScene();persist();audio.room(true);audio.play('reveal',.25);announce('乐声，又停在了这里。循迹查看。');
 }
 async function approach(){
  world.classList.remove('open','journey');world.classList.add('visible');
  await transition('scroll-ready',{background:C.media.scroll,keepWorld:true});
 }
 async function unroll(){
  if(busy)return;lock(true);clearType();const token=++epoch;ui.classList.add('leaving');audio.play('unroll',.8);
  await wait(300);if(token!==epoch)return;world.classList.add('open');
  await wait(C.motion.unroll);if(token!==epoch)return;
  line=0;setState('dialogue');render();lock(false);focusScene();persist();audio.play('reveal',.3);
 }
 async function advance(){
  if(busy||state!=='dialogue')return;
  if(performance.now()-lastAdvance<180)return;lastAdvance=performance.now();
  if(typing){completeType();audio.play('hover',.18);return;}
  if(line<C.dialogue.length-1){line++;await transition('dialogue',{keepWorld:true});}else await transition('choice',{keepWorld:true});
 }
 async function select(value){choice=value;progress.accepted=true;await transition('response',{keepWorld:true});}
 async function follow(){if(typing){completeType();return;}await transition('scroll',{keepWorld:true});}
 async function activate(){
  if(busy||state!=='scroll')return;lock(true);const token=++epoch;setState('activating');game.classList.add('activating');
  const first=ui.querySelector('.mark');first.disabled=true;first.classList.remove('available');first.classList.add('chosen');first.querySelector('img').src='assets/ui/soundmark-01-activated.svg';
  ui.insertAdjacentHTML('beforeend',`<div class="resonance go"></div><div class="resonance go second"></div><svg class="map-light" viewBox="0 0 600 500" aria-hidden="true"><path d="M310 270 L260 270 L260 220 L160 220 L160 110 L70 110 M260 220 L360 220 L360 130 L470 130 M160 220 L90 220 L90 340 L240 340 L240 430 M260 270 L400 270 L400 360 L530 360 M160 110 L160 50 L340 50 M90 340 L40 340"/></svg>`);
  audio.play('bell',1,.5);audio.play('passage',.52,1.1);await wait(1250);if(token!==epoch)return;world.classList.add('journey');
  await wait(2350);if(token!==epoch)return;
  progress.firstMarkActivated=true;progress.chapterEntryReady=true;progress.chapter=C.chapter.id;
  // The first act mounts in this same stage; fullscreen and journey stay intact.
  window.dispatchEvent(new CustomEvent('changan:chapter-ready',{detail:{...progress,chapterId:C.chapter.id}}));
  await backdrop(C.media.scroll);ui.classList.add('leaving');await wait(350);world.classList.remove('visible');
  setState('chapter');render();lock(false);focusScene();persist();audio.play('chapter',.5);game.classList.remove('activating');
 }
 async function resume(){
  const s=readSave();if(!s)return;audio.unlock();audio.preload();audio.room(true);progress={...s};line=s.line;choice=s.choice;
  const next=s.scene;const bg=next==='interrupt'?C.media.filmEnd:next==='keeper'?C.media.keeper:C.media.scroll;
  const paper=['scroll-ready','dialogue','choice','response','scroll'].includes(next);
  if(paper){world.classList.toggle('open',next!=='scroll-ready');world.classList.remove('journey');world.classList.add('visible');}
  await transition(next,{background:bg,keepWorld:paper});
 }
 async function returnCover(){
  saved=readSave();audio.room(false);film.pause();clearTimeout(stallTimer);cancelAnimationFrame(videoTimer);await transition('cover',{background:C.media.cover});
 }
 function dispatch(action){
  if(!action)return;
  if(action==='start'){startVideo();return;}
  if(action==='next'){advance();return;}
  if(action==='activate'){activate();return;}
  
  switch(action){
   case'resume':if(Journey.read().route!=='prologue')Journey.go(Journey.read().route);else resume();break;
   case'investigate':transition('keeper',{background:C.media.keeper});break;
   case'approach':approach();break;
   case'unroll':unroll();break;
   case'accept':case'ask':select(action);break;
   case'follow':follow();break;
   case'review-scroll':world.classList.remove('journey');world.classList.add('visible','open');transition('scroll',{keepWorld:true});break;
   case'return-cover':returnCover();break;
   case'retry-video':ui.innerHTML='';ui.className='';game.classList.remove('prompt-visible');audio.unlock();film.play().then(()=>{armStall();tickVideo();}).catch(()=>videoRecovery('浏览器尚未开始播放，请再次点击继续播放。'));break;
   case'skip-error':endVideo(true);break;
   case'menu-close':closeMenu();break;
   case'menu-cover':menu.close();menuWasPlaying=false;returnCover();break;
   case'menu-restart':$('#menu-title').textContent='重新开启序章？';menu.querySelector('p').textContent='本次进度将被新的旅程替换。';$('#menu-actions').innerHTML=ribbon('重新开始','confirm-restart',{primary:true})+ribbon('继续当前故事','menu-close',{outline:true});bind($('#menu-actions'));break;
   case'confirm-restart':menu.close();menuWasPlaying=false;try{localStorage.removeItem(C.saveKey);}catch{}saved=null;startVideo();break;
  }
 }
 function openMenu(){
  if(busy)return;menuWasPlaying=state==='video'&&!film.paused;film.pause();clearTimeout(stallTimer);audio.suspend();
  $('#menu-title').textContent='暂歇片刻';menu.querySelector('p').textContent='故事会等你回来。';
  $('#menu-actions').innerHTML=ribbon('继续故事','menu-close',{primary:true})+ribbon('重新开始','menu-restart',{outline:true})+'<button class="text-action" data-action="menu-cover">返回封面</button>';bind($('#menu-actions'));menu.showModal();
 }
 function closeMenu(){menu.close();audio.resume();if(menuWasPlaying&&state==='video'){film.play().catch(()=>videoRecovery('点击继续播放，回到夜宴。'));armStall();}menuWasPlaying=false;}
 function toggleMute(){audio.mute(!audio.muted);Journey.mute(audio.muted);film.muted=audio.muted;$('#sound-toggle').setAttribute('aria-pressed',String(audio.muted));$('#sound-toggle').setAttribute('aria-label',audio.muted?'开启声音':'关闭声音');$('#sound-toggle').title=(audio.muted?'开启声音':'关闭声音')+' · M';$('#sound-toggle img').src=`assets/ui/icon-sound-${audio.muted?'off':'on'}.svg`;try{localStorage.setItem(C.saveKey+'-muted',String(audio.muted));}catch{}toast(audio.muted?'声音已关闭':'声音已开启');}
 async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(game.requestFullscreen)await game.requestFullscreen();else toast('当前浏览器不支持全屏，横置屏幕可获得更完整的画面。');}catch{toast('暂时无法全屏，可尝试横置屏幕。');}}
 $('#sound-toggle').addEventListener('click',()=>{audio.unlock();toggleMute();});$('#fullscreen-toggle').addEventListener('click',fullscreen);$('#menu-toggle').addEventListener('click',openMenu);
 menu.addEventListener('cancel',e=>{e.preventDefault();closeMenu();});
 document.addEventListener('fullscreenchange',()=>{$('#fullscreen-toggle').setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏');$('#fullscreen-toggle img').src=`assets/ui/icon-${document.fullscreenElement?'fullscreen-exit':'fullscreen'}.svg`;});
 document.addEventListener('keydown',e=>{
  if(GameViews.active!=='prologue')return;
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key.toLowerCase()==='m'){toggleMute();return;}if(e.key.toLowerCase()==='f'){fullscreen();return;}
  if(e.key==='Escape'&&!menu.open){e.preventDefault();openMenu();return;}
  if(menu.open||busy||!['Enter',' '].includes(e.key))return;
  if(document.activeElement?.tagName==='BUTTON')return;
  const primary=ui.querySelector('[data-primary]:not(:disabled)');if(primary){e.preventDefault();primary.click();}
 });
 document.addEventListener('visibilitychange',()=>{
  if(GameViews.active!=='prologue')return;
  if(document.hidden){hiddenWasPlaying=state==='video'&&!film.paused;film.pause();clearTimeout(stallTimer);audio.suspend();}
  else if(!menu.open){audio.resume();if(hiddenWasPlaying&&state==='video'){film.play().catch(()=>videoRecovery('点击继续播放，回到夜宴。'));armStall();}hiddenWasPlaying=false;}
 });
 film.addEventListener('ended',()=>endVideo());film.addEventListener('error',()=>{if(state==='video')videoRecovery('影片暂时无法播放。可以重试，或循静帧继续故事。');});
 film.addEventListener('waiting',()=>{if(state==='video'&&!menu.open){loading.hidden=false;armStall();}});
 film.addEventListener('playing',()=>{loading.hidden=true;clearTimeout(stallTimer);});film.addEventListener('timeupdate',()=>{if(state==='video'&&film.readyState>=3){loading.hidden=true;clearTimeout(stallTimer);}});
 film.src=C.media.videoA;
 saved=readSave();try{if(Journey.read().muted){audio.muted=false;toggleMute();$('#toast').classList.remove('show');}}catch{}
 render();
 // Decode quietly behind the cover. A failed optional image never blocks the player.
 [C.media.keeper,C.media.scroll,C.media.filmEnd].forEach(src=>{const im=new Image();im.src=src;im.decode().catch(()=>{});});
 ['primary','choice'].forEach(kind=>['hover','pressed','focus'].forEach(state=>['left','center','right'].forEach(part=>{const im=new Image();im.src=`assets/ui/${kind}-${state}-${part}.svg`;})));
 window.ChanganGame={suspend(){clearType();audio.room(false);audio.suspend();film.pause();clearTimeout(stallTimer);cancelAnimationFrame(videoTimer);},async cover(){if(audio.muted!==Journey.read().muted)toggleMute();await returnCover();},getSnapshot:()=>({state,line,choice,busy,typing,muted:audio.muted,progress:{...progress},audioFailures:[...audio.failures]}),getChapterHandoff:()=>progress.chapterEntryReady?{chapterId:C.chapter.id,choice,firstMarkActivated:true,accepted:progress.accepted}:null};
 GameViews.restore();
})();
