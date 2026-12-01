window.mountChapters = function(scope) {
const events=new AbortController();const onDocument=(type,fn)=>document.addEventListener(type,fn,{signal:events.signal});
const cityCards = [
  { name: '钟声', source: '钟亭', x: 12, y: 38, audio: 'bell.wav', clue: '一声悠远的金鸣，从高处缓缓荡开。' },
  { name: '摊贩叫卖', source: '摊贩', x: 88, y: 61, audio: 'vendor.mp3', clue: '热腾腾的摊前，有人扬声招呼往来的客人。' },
  { name: '车轮马蹄', source: '马车', x: 66, y: 65, audio: 'carriage.mp3', clue: '一阵有节奏的踏响，正沿着石板路靠近。' },
  { name: '行人脚步', source: '赶路的行人', x: 36, y: 64, audio: 'cloth-footsteps.wav', clue: '衣袂轻扬，有人正快步穿过街心。' },
];

const laneCards = [
  {
    name: '这达', speaker: '商贩', line: '来咧？往这达坐。', meaning: '这里', audio: 'line-1.mp3',
    answer: '来了？坐这边。', distractor: '来了？去那边排队。',
  },
  {
    name: '木乱', speaker: '顾客', line: '额今儿个跑了一晌，心里木乱得很，先给额来碗面！', meaning: '心烦、不舒坦', audio: 'line-2.mp3',
    answer: '今天忙活了大半天，心烦意乱，想先吃碗面。', distractor: '今天玩得特别痛快，心情不错，想吃碗面庆祝。',
  },
  {
    name: '么麻达', speaker: '商贩', line: '么麻达！你先坐着谝会儿闲传，面额现给你扯。', meaning: '没问题', audio: 'line-3.mp3',
    answer: '没问题！你先坐着聊会儿，我给你现做面。', distractor: '面已经卖完了，你先坐着等等，看还有没有。',
  },
  {
    name: '克里马擦', speaker: '顾客', line: '还谝啥哩！你克里马擦些，额都饿得心慌咧！', meaning: '麻利些', audio: 'line-4.mp3',
    answer: '还聊什么呀！动作快些，我都饿得难受了！', distractor: '别急着做面，先陪我聊聊天，我还不太饿。',
  },
];

const acts = {
  city: { label: '第一幕', title: '城中寻声', group: '城中回响', image: 'city.png', cards: cityCards },
  lane: { label: '第二幕', title: '街巷听言', group: '街巷乡音', image: 'lane.png', cards: laneCards },
  next: { label: '第三幕', title: '烟火成拍', image: 'lane.png' },
};

const stage = scope.querySelector('#stage');
const scene = scope.querySelector('#scene');
const chapter = scope.querySelector('#chapter');
const marks = scope.querySelector('#marks');
const moment = scope.querySelector('#moment');
const collection = scope.querySelector('#collection');
const folio = scope.querySelector('#folio');
const player = scope.querySelector('#sound-player');
function feedback(name){ChanganSFX.play(name.split('_')[0]);}
let state;
let receiptTimer;
let disposed = false;
function scheduleCityAdvance() {
  clearTimeout(receiptTimer);
  receiptTimer = setTimeout(() => {
    if (disposed || state.act !== 'city' || state.phase !== 'received') return;
    if (folio.open || document.hidden) { scheduleCityAdvance(); return; }
    state.notice = '';
    if (state.step === 3) state.phase = 'complete';
    else { state.step += 1; state.phase = 'task'; }
    render();
    if (state.phase === 'task') playSound(cityCards[state.step]);
    focusView();
  }, 850);
}
let activeBackdrop;
let activeSound = '';
let playbackId = 0;
let soundMessage = '';

function updateSoundStatus(message) {
  soundMessage = message;
  scope.querySelectorAll('.sound-status').forEach((element) => {
    element.textContent = message;
  });
}

function stopSound() {
  playbackId += 1;
  activeSound = '';
  player.pause();
  player.removeAttribute('src');
  player.load();
  updateSoundStatus('');
}

function playSound(card) {
  const id = ++playbackId;
  activeSound = card.audio;
  player.src = `chapters/assets/audio/${card.audio}`;player.muted=Journey.read().muted;player.volume=ChanganSFX.volume;
  updateSoundStatus('播放中');
  player.play().catch(() => {
    if (id === playbackId) updateSoundStatus('播放未开始，可点击重听。');
  });
}

function listenButton(label, act = state.act, index = state.step) {
  return `<button type="button" class="quiet" data-action="listen" data-act="${act}" data-index="${index}">${label}</button>
    <span class="sound-status" role="status">${soundMessage}</span>`;
}

player.addEventListener('ended', () => updateSoundStatus(''));
player.addEventListener('timeupdate', () => {
  if (activeSound === 'carriage.mp3' && player.currentTime >= 6) stopSound();
});
folio.addEventListener('close',()=>{stopSound();feedback('paper');});

function jump(act) {
  stopSound();
  state = {
    act,
    phase: 'intro',
    step: 0,
    owned: { city: act === 'city' ? 0 : 4, lane: act === 'next' ? 4 : 0 },
    lit: { city: act !== 'city', lane: act === 'next' },
    notice: '',
    subtitle: true,
  };
  render();
}

function icon(name) {
  return `<img src="chapters/assets/ui/${name}.svg" alt="" aria-hidden="true">`;
}

function ribbon(label, action) {
  return `<button type="button" class="ribbon" data-action="${action}"><span class="sign-skin" aria-hidden="true">${['left','center','right'].map(p=>`<img src="assets/ui/primary-default-${p}.svg" alt="">`).join('')}</span><img class="joint" src="assets/ui/rail-action-joint.svg" alt=""><span class="sign-label">${label}</span></button>`;
}

function story(eyebrow, content) {
  return `<article class="story ${state.act}"><img class="narrative-rail" src="assets/ui/narrative-rail-long.svg" alt=""><p class="eyebrow">${eyebrow}</p>${content}</article>`;
}

function renderBackdrop() {
  if (activeBackdrop !== state.act) {
    activeBackdrop = state.act;
    const act = acts[state.act];
    scene.innerHTML = `<div class="scenery"><img class="backdrop" src="chapters/assets/${act.image}" alt="">
      <div class="veil ${state.act}"></div><div id="hotspots"></div></div><div class="frame"></div>`;
  }

  const showSpots = state.act === 'city' && ['task', 'received'].includes(state.phase);
  scene.querySelector('#hotspots').innerHTML = showSpots ? cityCards.map((card, index) => {
    const found = state.phase === 'received' && index === state.step;
    return `<button type="button" class="hotspot${found ? ' found' : ''}" style="--x:${card.x}%;--y:${card.y}%"
      aria-label="寻找${card.source}的声音" data-action="find" data-index="${index}" ${state.phase === 'received' ? 'disabled' : ''}></button>`;
  }).join('') : '';
}

function renderMarks() {
  const shortNames = ['城中', '街巷', '烟火', '山河'];
  marks.innerHTML = shortNames.map((name, index) => {
    const id = ['city', 'lane', 'kitchen', 'mountain'][index];
    const lit = Journey.read().marks.includes(id);
    const current = state.act === id;
    const skin = lit ? 'collected' : current ? 'available' : 'dormant';
    const label = `${name}声纹，${lit ? '已点亮' : '未点亮'}`;
    return `<button type="button" class="mark${lit ? ' lit' : ''}${current ? ' current' : ''}" data-action="folio" data-act="${id}"
      aria-label="${label}" ${current ? 'aria-current="step"' : ''}>${icon(`soundmark-0${index + 1}-${skin}`)}<span>${name}</span></button>`;
  }).join('');
}

function slots(id, fresh = false) {
  return `<div class="slots">${acts[id].cards.map((card, index) => {
    if (index >= state.owned[id]) {
      return `<div class="slot" data-position="${String(index+1).padStart(2,'0')}" aria-label="第${index + 1}张，未收录">${icon('sound-slot-empty')}<span>未收录</span></div>`;
    }
    const animate = fresh && index === state.step ? ' fresh' : '';
    return `<button type="button" class="slot owned${animate}" data-position="${String(index+1).padStart(2,'0')}" data-action="card" data-act="${id}" data-index="${index}">
      <img src="assets/ui/soundmark-0${id==='city'?1:2}-activated.svg" alt="" draggable="false"><span>${card.name}</span></button>`;
  }).join('')}</div>`;
}

function renderCollection() {
  if (state.act === 'next' || state.phase === 'intro') {
    collection.innerHTML = '';
    return;
  }

  const act = acts[state.act];
  collection.innerHTML = `<section class="rack ${state.act}" aria-label="本幕声卡">
    <div class="rack-heading"><h2>${act.group}</h2><span>已收录 ${state.owned[state.act]} / 4</span></div>
    ${slots(state.act, state.phase === 'received')}</section>`;
}

function introView() {
  const act = acts[state.act];
  const city = state.act === 'city';
  const description = city
    ? '钟鸣、叫卖、车马与脚步，藏在长安的街市里。循着线索找到四种声音，将它们逐一收入声谱。'
    : '面馆里传来一段关中乡音。跟着商贩与顾客的对话，辨一辨话里的意思，收录四句街巷乡音。';
  return story(city?'守谱人的叮嘱':'街巷传来人声', `<h1>${act.title}</h1><p class="copy">${city?'先听一声，再循着声音去找。<br>': '穿过街市，一声招呼从面馆传来。<br>'}${description}</p>${ribbon(city ? '循声寻去' : '听听他们说什么', 'start')}<p class="whisper">点击长签继续 · 空格 / Enter 也可推进</p>`);
}

function cityView() {
  const card = cityCards[state.step];
  return story(`寻声 · 第 ${state.step + 1} / 4 声`, `<h2>循声辨源</h2><p class="copy">${card.clue}</p>
    <div class="scene-tools">${listenButton('重听这一声')}</div>
    <p class="whisper" role="status">${state.notice || '点击街景中的金色标记，寻找声音的来处。'}</p>`);
}

function laneView() {
  const card = laneCards[state.step];
  const entries = state.step % 2 === 0 ? [card.answer, card.distractor] : [card.distractor, card.answer];
  const choices = entries.map((choice, index) => `<button type="button" class="choice" data-action="answer" data-correct="${choice === card.answer}">
    <span>${index === 0 ? '甲' : '乙'}</span><span>${choice}</span></button>`).join('');
  return story(`${card.speaker} · 第 ${state.step + 1} / 4 句`, `<h2>${card.speaker}</h2><p class="task-instruction">听一听这句乡音，再选出它的意思。</p>
    ${state.subtitle ? `<p class="subtitle">「${card.line}」</p>` : ''}
    <div class="choices">${choices}</div>
    <div class="scene-tools"><button type="button" class="quiet" data-action="subtitle" aria-pressed="${state.subtitle}">${state.subtitle ? '隐藏台词' : '显示台词'}</button>
      ${listenButton('重听这句')}</div>
    <p class="whisper" role="status">${state.notice || '选错也无妨，可以重听后再试。'}</p>`);
}

function receivedView() {
  const card = acts[state.act].cards[state.step];
  const detail = state.act === 'city' ? '这段声音已收入声谱。' : `「${card.name}」是${card.meaning}。`;
  const line = card.line ? `<p class="subtitle">「${card.line}」</p><p class="whisper">${card.answer}</p>` : '';
  const next = state.step === 3 ? '查看本幕收录' : state.act === 'city' ? '继续寻声' : '继续下一句';
  return story('声入长安谱', `<h2>${card.name}已收录</h2><p class="copy">${detail}</p>${line}${state.act === 'city' ? '<p class="whisper" role="status">声卡已归槽</p>' : ribbon(next, 'advance')}`);
}

function completeView() {
  const city = state.act === 'city';
  const lit = state.lit[state.act];
  return story(lit ? '声纹已亮' : '四声已齐', lit
    ? `<h2>${city ? '城中回响' : '街巷乡音'}</h2>
       <p class="copy">${city ? '第一道声纹' : '第二道声纹'}已点亮。已收录的声卡可在终章选入乐段。</p>
       ${ribbon(city ? '循人声，入街巷' : '带着乡音，继续向前', 'next-act')}`
    : `<h2>四张小声卡，悉数归谱</h2><p class="copy">点亮${city ? '城中' : '街巷'}声纹，沿着余音继续向前。</p>${ribbon('点亮声纹', 'light')}`);
}

function nextView() {
  return `<article class="next-screen"><p class="eyebrow">下一幕 · 两道声纹已点亮</p>
    <h1 class="next-title">第三幕 · 烟火成拍</h1><p class="copy">门帘之后，案板与灶火奏起了新的节拍。</p>
    <p class="whisper">四声乡音已收入声谱。掀开门帘，听案板与灶火接续这一曲。</p>${ribbon('掀帘入灶间', 'continue-finale')}</article>`;
}

function render() {
  Journey.checkpoint('chapters',state);document.title='一曲入长安 · '+acts[state.act].title;
  const act = acts[state.act];
  chapter.innerHTML = `<p class="chapter-name">一曲入长安</p><p class="chapter-sub">${act.label} · ${act.title}</p>`;
  renderBackdrop();stage.dataset.act=state.act;stage.dataset.phase=state.phase;
  renderMarks();
  renderCollection();
  const views = { intro: introView, task: state.act === 'city' ? cityView : laneView, received: receivedView, complete: completeView };
  moment.innerHTML = state.act === 'next' ? nextView() : views[state.phase]();
  if (state.act === 'city' && state.phase === 'received') scheduleCityAdvance();
  scope.querySelectorAll('[data-jump]').forEach((button) => {
    if (button.dataset.jump === state.act) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
}

function openFolio(id, index) {
  feedback('paper');
  if(['kitchen','mountain'].includes(id)){const group=CHANGAN_SOUND_LIBRARY.find(c=>c.id===id),owned=Journey.read().owned;folio.innerHTML=`<form method="dialog"><button class="quiet close">关闭声谱</button></form><p class="eyebrow">长安声谱</p><h2 id="folio-title">${group.name}</h2><p class="copy">已收录 ${group.cards.filter(c=>owned.includes(c.id)).length} / 4</p><div class="slots">${group.cards.map((c,i)=>`<button class="slot" data-extra-listen="${i}" ${owned.includes(c.id)?'':'disabled'}>${icon('sound-slot-'+(owned.includes(c.id)?'collected':'empty'))}<span>${c.name}</span></button>`).join('')}</div>`;folio.querySelectorAll('[data-extra-listen]').forEach(b=>b.onclick=()=>{stopSound();player.src=group.cards[+b.dataset.extraListen].sample;player.muted=Journey.read().muted;player.volume=ChanganSFX.volume;player.play().catch(()=>{});});if(!folio.open)folio.showModal();return;}
  const act = acts[id];
  const card = Number.isInteger(index) ? act.cards[index] : undefined;
  let content;
  if (card) {
    content = card.line ? `<p class="subtitle">「${card.line}」</p><p class="copy">${card.answer}</p>` : `<p class="copy">声源 · ${card.source}</p>`;
  } else if (act?.cards) {
    const markState = state.lit[id] ? '声纹已点亮' : '声纹未点亮';
    content = `<p class="copy">${markState} · 已收录 ${state.owned[id]} / 4</p>${slots(id)}`;
  } else {
    content = '<p class="copy">这一幕尚未点亮。集齐该幕的小声卡，即可点亮它的声纹。</p>';
  }
  folio.innerHTML = `<form method="dialog"><button class="quiet close" aria-label="关闭声谱">关闭</button></form>
    <p class="eyebrow">${card ? '小声卡 · 已收录' : '长安声谱'}</p><h2 id="folio-title">${card?.name || act?.group || act?.title || '山河应和'}</h2>
    ${content}${card ? `<div class="scene-tools">${listenButton('试听声卡', id, index)}</div><p class="whisper">可在终章选入乐段。</p>` : ''}`;
  if (!folio.open) folio.showModal();
  else folio.querySelector('button').focus();
}

function collect() {
  stopSound();
  state.owned[state.act] = state.step + 1;Journey.collect(state.act,state.step);
  state.phase = 'received';feedback('bamboo_08');
}

stage.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, act, index, correct } = button.dataset;
  switch (action) {
    case 'close-folio':folio.close();return;
    case 'cover':folio.close();stopSound();GameViews.enter('prologue');return;
    case 'continue-finale':feedback('bamboo');stopSound();Journey.go('act3');return;
    case 'start':feedback('bamboo');
      state.phase = 'task';
      break;
    case 'find':
      if (Number(index) === state.step) collect();
      else state.notice = '这不是刚才的声响。沿着线索再找一找。';
      break;
    case 'answer':
      if (correct === 'true') collect();
      else state.notice = '这句另有一层意思。再看看台词，试一试。';
      break;
    case 'subtitle':feedback('bamboo');
      state.subtitle = !state.subtitle;
      break;
    case 'advance':
      stopSound();feedback('bamboo_08');
      state.notice = '';
      if (state.step === 3) state.phase = 'complete';
      else {
        state.step += 1;
        state.phase = 'task';
      }
      break;
    case 'light':
      state.lit[state.act] = true;Journey.light(state.act);feedback('bowl_10');
      break;
    case 'next-act':feedback('bamboo');
      if(state.act==='lane'){stopSound();Journey.go('act3');return;}jump('lane');
      focusView();
      return;
    case 'restart':
      jump('city');
      focusView();
      return;
    case 'folio':
      openFolio(act);
      return;
    case 'card':
      openFolio(act, Number(index));
      return;
    case 'listen':
      playSound(acts[act].cards[Number(index)]);
      return;
  }
  render();
  if (state.phase === 'task' && (action === 'start' || action === 'advance')) {
    playSound(acts[state.act].cards[state.step]);
  }
  if (action === 'subtitle') moment.querySelector('[data-action="subtitle"]').focus();
  else focusView();
});

function focusView() {
  const heading = moment.querySelector('.story, .next-screen');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

scope.querySelectorAll('[data-jump]').forEach((button) => {
  button.addEventListener('click', () => {
    jump(button.dataset.jump);
    focusView();
  });
});
scope.querySelector('#reset')?.addEventListener('click', () => {
  jump('city');
  focusView();
});
const fullscreen = scope.querySelector('#fullscreen');
fullscreen.hidden = !document.documentElement.requestFullscreen;
fullscreen.addEventListener('click', () => GameViews.fullscreen());
function updateFullscreen(){fullscreen.setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏');fullscreen.querySelector('img').src=`assets/ui/icon-${document.fullscreenElement?'fullscreen-exit':'fullscreen'}.svg`;}
onDocument('fullscreenchange',updateFullscreen);updateFullscreen();
const restored=Journey.read().chapters;if(restored&&acts[restored.act]&&['intro','task','received','complete'].includes(restored.phase)){state=restored;render();}else if(restored?.act==='next'){state=restored;render();}else jump('city');
function updateMute(){player.muted=Journey.read().muted;ChanganSFX.sync();const b=scope.querySelector('#chapter-mute');b.setAttribute('aria-label',player.muted?'开启声音':'关闭声音');b.setAttribute('aria-pressed',String(player.muted));b.querySelector('img').src=`assets/ui/icon-sound-${player.muted?'off':'on'}.svg`;}
scope.querySelector('#chapter-home').onclick=()=>{stopSound();openPause();};
scope.querySelector('#chapter-mute').onclick=()=>{Journey.mute(!Journey.read().muted);updateMute();};
function openPause(){folio.innerHTML=`<h2 id="folio-title">暂歇片刻</h2><p class="copy">已收录的声音，都留在谱中。</p><form method="dialog">${ribbon('继续旅程','close-folio')}</form><button class="quiet" data-action="cover">返回封面</button>`;folio.showModal();}
onDocument('visibilitychange',()=>{if(document.hidden){player.pause();updateSoundStatus('已暂停，点击重听继续。');}});
window.ChanganChapters={snapshot:()=>structuredClone(state)};updateMute();

scope.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;if(e.key==='Escape'&&!folio.open){e.preventDefault();openPause();return;}if(folio.open)return;if(e.key.toLowerCase()==='m'){scope.querySelector('#chapter-mute').click();return;}if(e.key.toLowerCase()==='f'){fullscreen.click();return;}if(['Space','Enter'].includes(e.code)&&!e.target.closest('button,input')){const b=moment.querySelector('[data-action=start],[data-action=advance],[data-action=light],[data-action=next-act],[data-action=continue-finale]');if(b){e.preventDefault();b.click();}}});

return ()=>{disposed=true;clearTimeout(receiptTimer);events.abort();stopSound();if(folio.open)folio.close();delete window.ChanganChapters;};
};
