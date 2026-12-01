window.mountAct4=function(scope){
const runtime=createActRuntime(scope,'act4');
const {window,document,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame,cancelAnimationFrame}=runtime;
/* ============================================================
   scenegraph.js —— 组件工厂
   所有 UI 资产一律走 <img src>，绝不内联 SVG
   （57 个 SVG 共用 id="silk"/"weave"，内联会串色）
   ============================================================ */
(function () {
  'use strict';

  var W = window.Changan = window.Changan || {};

  var SVG_BASE = 'assets/ui/';
  var IMG_BASE = 'assets/';

  function svg(id) { return SVG_BASE + id + '.svg'; }

  function asset(id, cls, alt) {
    return '<img class="' + (cls || '') + '" src="' + svg(id) + '" alt="' +
      (alt || '') + '" draggable="false">';
  }

  /* 三段式长签：88 左端饰 + 可延展中段 + 103 右端饰 */
  function ribbonHTML(text, kind) {
    kind = kind || 'primary';
    function cap(p) { return asset(kind + '-default-' + p); }
    return '<button class="ribbon-button" type="button" data-kind="' + kind + '">' +
      '<span class="ribbon-skin" aria-hidden="true">' +
        cap('left') + cap('center') + cap('right') +
      '</span>' +
      '<span class="ribbon-label">' + text + '</span>' +
      '</button>';
  }

  function setRibbonVisual(btn, state) {
    btn.dataset.visual = state;
    var kind = btn.dataset.kind || 'primary';
    var imgs = btn.querySelectorAll('.ribbon-skin img');
    ['left', 'center', 'right'].forEach(function (p, i) {
      if (imgs[i]) imgs[i].src = svg(kind + '-' + state + '-' + p);
    });
  }

  function bindRibbon(btn) {
    btn.addEventListener('pointerenter', function () {
      if (!btn.disabled) setRibbonVisual(btn, 'hover');
    });
    btn.addEventListener('pointerleave', function () {
      setRibbonVisual(btn, btn.disabled ? 'disabled'
        : (document.activeElement === btn ? 'focus' : 'default'));
    });
    btn.addEventListener('focus', function () {
      if (!btn.disabled) setRibbonVisual(btn, 'focus');
    });
    btn.addEventListener('blur', function () {
      setRibbonVisual(btn, btn.disabled ? 'disabled' : 'default');
    });
    btn.addEventListener('pointerdown', function () {
      if (!btn.disabled) setRibbonVisual(btn, 'pressed');
    });
    btn.addEventListener('pointerup', function () {
      if (!btn.disabled) setRibbonVisual(btn, 'hover');
    });
  }

  function setRibbonLabel(btn, text) {
    var l = btn.querySelector('.ribbon-label');
    if (l) l.textContent = text;
  }

  function setRibbonDisabled(btn, disabled) {
    btn.disabled = !!disabled;
    setRibbonVisual(btn, disabled ? 'disabled' : 'default');
  }

  /* 预取，避免首次换底板时白闪 */
  function preload(ids) {
    ids.forEach(function (id) { var im = new Image(); im.src = svg(id); });
  }

  function img(id, cls, alt) {
    var el = document.createElement('img');
    el.className = cls || '';
    el.src = svg(id);
    el.alt = alt || '';
    el.draggable = false;
    return el;
  }

  W.SG = {
    SVG_BASE: SVG_BASE,
    IMG_BASE: IMG_BASE,
    svg: svg,
    asset: asset,
    img: img,
    ribbonHTML: ribbonHTML,
    bindRibbon: bindRibbon,
    setRibbonVisual: setRibbonVisual,
    setRibbonLabel: setRibbonLabel,
    setRibbonDisabled: setRibbonDisabled,
    preload: preload
  };
})();


/* ============================================================
   act4/main.js —— 第四幕「山河应和」节奏挑战控制器
   状态：boot → intro → brief → demo → play → result
        → （第三轮）finale → collected
   节奏引擎（B1）：音符位置与判定一律以 AudioContext.currentTime
   为唯一时间基准，rAF 只做渲染，不用 setInterval 计时。
   ============================================================ */
(function () {
  'use strict';

  var SG = window.Changan.SG;
  var Progress = window.Changan.progress;
  var Seam = window.Changan.Seam;
  var AudioBank = window.Changan.AudioBank;

  /* 键位映射（B5：J=腰鼓 K=锣 L=镲，常量可配置） */
  var KEYS = {};

  var INSTRUMENTS = [
    { key: 'drum-dong',    name: '腰鼓', ono: '咚', keyLabel: 'J', lane: 0 },
    { key: 'gong-dang',    name: '锣',   ono: '当', keyLabel: 'K', lane: 1 },
    { key: 'cymbal-qiang', name: '镲',   ono: '锵', keyLabel: 'L', lane: 2 }
  ];
  var BY_KEY = {};
  INSTRUMENTS.forEach(function (i) { BY_KEY[i.key] = i; KEYS['Key'+i.keyLabel]=i.key; });

  var ROUNDS = [
    {
      name: '第一轮 · 初试鼓点',
      seq: ['drum-dong', 'drum-dong', 'cymbal-qiang'],
      task: '听听「咚、咚、锵」，试着跟着敲一遍。',
      done: '第一轮完成！咚、咚、锵！鼓点已经跟上了。',
      nextLabel: '挑战下一段'
    },
    {
      name: '第二轮 · 鼓声应和',
      seq: ['drum-dong', 'gong-dang', 'drum-dong', 'cymbal-qiang'],
      task: '节奏变了！听清鼓、锣与镲的次序，跟着敲出这一段。',
      done: '第二轮完成！鼓声与锣镲交错，山河间的节奏越来越热烈了。',
      nextLabel: '最终挑战'
    },
    {
      name: '第三轮 · 山河齐鸣',
      seq: ['drum-dong', 'drum-dong', 'gong-dang', 'drum-dong', 'cymbal-qiang', 'drum-dong'],
      task: '最后一段，鼓声更急了！跟上节奏，让这一曲在山河间响起来！',
      done: '最终挑战完成！一阵腰鼓，响彻山河！',
      nextLabel: '奏响山河齐鸣'
    }
  ];

  /* 节奏常量（秒）：示范间隔 550ms（B4），判定 ±150/±350ms（B3） */
  var LEAD_IN = 1.5, GAP = 0.55, TRAVEL = 1.9, PERFECT = 0.15, GOOD = 0.35;

  var stageEl = document.getElementById('stage');
  var introEyebrow = document.getElementById('act-eyebrow');
  var introTitle = document.getElementById('act-title');
  var hintEl = document.getElementById('task-hint');
  var s1Actions = document.getElementById('s1-actions');
  var roundName = document.getElementById('round-name');
  var hitTally = document.getElementById('hit-tally');
  var replayDemoBtn = document.getElementById('replay-demo');
  var resultLine = document.getElementById('result-line');
  var trackEl = document.getElementById('track');
  var laneEls = [
    document.getElementById('lane-0'),
    document.getElementById('lane-1'),
    document.getElementById('lane-2')
  ];
  var padsEl = document.getElementById('pads');
  var roundActions = document.getElementById('round-actions');
  var marksEl = document.getElementById('marks');
  var marksNote = document.getElementById('marks-note');
  var toastEl = document.getElementById('toast');
  var judgePop = document.getElementById('judge-pop');
  var collectedLayer = document.getElementById('collected-layer');
  var ccClips = document.getElementById('cc-clips');
  var collectedActions = document.getElementById('collected-actions');
  var soundToggle = document.getElementById('sound-toggle');
  var narrLine = document.getElementById('narr-line');
  var narrCount = document.getElementById('narr-count');
  var narrNext = document.getElementById('narr-next');

  var audio = new AudioBank();
  var REDUCED = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  

  var pads = {};
  var phase = 'boot';
  var upstreamMarks = [];      /* 上游（第三幕 handoff）真实收到的声纹 */
  var inbound = { fresh: true };
  var roundIdx = 0;
  var notes = [];
  var hits = 0;
  var rafId = null;
  var timers = [];
  var runwayCache = null;
  var btnJoin = null;
  var btnReplayRound = null;
  var btnNextRound = null;
  var finaleDirect = false;

  /* ---------------- 守谱人画外音（E2） ---------------- */

  var narrIdx = 0;
  var narrTimer = null;
  var narrTyping = false;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* 第二句由上游 lastCue 引出（docs/act-seam.md） */
  function narrLines() {
    if (inbound.fresh) {
      return [
        '穿过集市往北，山那头有鼓声。',
        '这回不用眼睛，也不用手排——用鼓槌跟上它。'
      ];
    }
    var cue = (inbound.lastCue && inbound.lastCue.label) || '上一程的余响';
    return [
      '「' + cue + '」已收进你的声谱。可长安的另一头，还有鼓声在等你。',
      '这回不用眼睛，也不用手排——用鼓槌跟上它。'
    ];
  }

  function showNarration() {
    narrIdx = 0;
    setStage('narr');
    typeNarr();
    try { narrNext.focus(); } catch (e) { /* 忽略 */ }
  }

  function typeNarr() {
    var lines = narrLines();
    var text = lines[narrIdx];
    /* 无障碍：系统要求减少动效时整句直出 */
    if (REDUCED) {
      narrLine.textContent = text;
      narrCount.textContent = pad2(narrIdx + 1) + ' / ' + pad2(lines.length);
      finishNarrType();
      return;
    }
    narrTyping = true;
    narrLine.classList.add('is-typing');
    narrLine.textContent = '';
    narrCount.textContent = pad2(narrIdx + 1) + ' / ' + pad2(lines.length);
    if (narrTimer) clearInterval(narrTimer);
    var i = 0;
    narrTimer = setInterval(function () {
      i++;
      narrLine.textContent = text.slice(0, i);
      if (i >= text.length) finishNarrType();
    }, 48);
  }

  function finishNarrType() {
    if (narrTimer) { clearInterval(narrTimer); narrTimer = null; }
    narrTyping = false;
    narrLine.textContent = narrLines()[narrIdx];
    narrLine.classList.remove('is-typing');
  }

  function narrAdvance() {
    if (phase !== 'narr') return;
    audio.cue('advance', 0.32, 0.6);
    if (narrTyping) { finishNarrType(); return; }
    var lines = narrLines();
    if (narrIdx < lines.length - 1) {
      narrIdx++;
      typeNarr();
    } else {
      finishNarrType();
      if (finaleDirect) startFinale();
      else startRound(0);
    }
  }

  /* ---------------- 通用 ---------------- */

  function say(text, ms) {
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    clearTimeout(say._t);
    say._t = setTimeout(function () { toastEl.classList.remove('is-on'); }, ms || 2800);
  }

  /* 各阶段的焦点落点（对齐一二幕演示 focusView） */
  var FOCUS_SEL = {
    intro: '#act-title',
    narr: '#narr-line',
    brief: '#round-name',
    demo: '#round-name',
    play: '#round-name',
    result: '#result-line',
    collected: '.collected-text h2'
  };

  function setStage(name) {
    phase = name;
    stageEl.dataset.stage = name;
    renderMarks();
    var target = FOCUS_SEL[name] && document.querySelector(FOCUS_SEL[name]);
    if (target) {
      target.tabIndex = -1;
      try { target.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
    }
  }

  function later(fn, ms) {
    var id = setTimeout(fn, Math.max(0, ms));
    timers.push(id);
    return id;
  }

  function clearTimers() {
    timers.forEach(function (id) { clearTimeout(id); });
    timers = [];
  }

  function clearNotes() {
    notes.forEach(function (n) { if (n.el.parentNode) n.el.remove(); });
    notes = [];
  }

  /* ---------------- 声谱 ---------------- */

  function buildMarks() {
    var html = '';
    for (var i = 1; i <= 4; i++) {
      /* 对齐一二幕演示：声纹可点，打开长安声谱弹窗 */
      html += '<button type="button" class="mark" data-mark="' + i + '" data-act="' + i + '" '
        + 'aria-label="第' + i + '道声纹，查看声谱">' +
        '<img src="' + SG.svg('soundmark-0' + i + '-dormant') + '" alt=""></button>';
    }
    marksEl.innerHTML = html;
    marksEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.mark') : null;
      if (btn && window.Changan && window.Changan.Folio) window.Changan.Folio.open(+btn.dataset.act);
    });
  }

  function renderMarks() {
    var st = Progress.read();
    var hasPending = false;
    for (var i = 1; i <= 4; i++) {
      var node = marksEl.querySelector('[data-mark="' + i + '"]');
      if (!node) continue;
      var state;
      if (i === 4) {
        state = phase === 'finale' ? 'activated'
          : (phase === 'collected' || st.cards['4'] ? 'collected' : 'available');
      } else {
        var got = st.unlocked.indexOf(i) >= 0 || upstreamMarks.indexOf(i) >= 0;
        if (got) {
          state = 'collected';
        } else {
          state = 'dormant';
          hasPending = i <= 2;
        }
      }
      node.querySelector('img').src = SG.svg('soundmark-0' + i + '-' + state);
      node.classList.toggle('is-current', i === 4 && state === 'available');
      node.classList.toggle('is-pending', i <= 2 && state === 'dormant');
      node.setAttribute('aria-label',
        '第' + i + '道声纹' + (i <= 2 && state === 'dormant' ? ' · 待第一、二幕补齐' : ''));
    }
    if (marksNote) marksNote.hidden = !hasPending;
  }

  /* ---------------- 乐器垫 ---------------- */

  function buildPads() {
    INSTRUMENTS.forEach(function (ins) {
      var label=document.querySelector('[data-lane="'+ins.lane+'"] .lane-tag');if(label)label.innerHTML='<b>'+ins.name+'</b><i>'+ins.ono+' · '+ins.keyLabel+'</i>';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'drum-pad';
      b.dataset.key = ins.key;
      b.setAttribute('aria-label', ins.name + '（' + ins.ono + '），键位 ' + ins.keyLabel);

      b.appendChild(SG.img('utility-frame-default', 'pad-frame'));
      b.appendChild(SG.img('utility-frame-hover', 'pad-frame f-hov'));
      b.appendChild(SG.img('utility-frame-focus', 'pad-frame f-foc'));

      var copy = document.createElement('span');
      copy.className = 'pad-copy';
      var name = document.createElement('b');
      name.className = 'pad-name';
      name.textContent = ins.name;
      var ono = document.createElement('i');
      ono.className = 'pad-ono';
      ono.textContent = ins.ono;
      copy.appendChild(name);
      copy.appendChild(ono);

      var kb = document.createElement('span');
      kb.className = 'pad-key';
      kb.textContent = ins.keyLabel;

      b.appendChild(copy);
      b.appendChild(kb);

      var lastPtr = 0;
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        lastPtr = Date.now();
        onInput(ins.key);
      });
      b.addEventListener('click', function () {
        if (Date.now() - lastPtr < 600) return;   /* 与 pointerdown 去重 */
        onInput(ins.key);
      });

      padsEl.appendChild(b);
      pads[ins.key] = b;
    });
  }

  function padHit(key) {
    var p = pads[key];
    if (!p) return;
    p.classList.add('is-hit');
    setTimeout(function () { p.classList.remove('is-hit'); }, 120);
  }

  /* ---------------- 音符 ---------------- */

  function runway() {
    if (runwayCache != null) return runwayCache;
    var w = laneEls[0].clientWidth;
    if (!w) return null;
    /* 音符中心（而非左缘）对齐判定线：left 4% + x + 半个音符宽 = 轨道区 86% */
    var nw = (notes.length && notes[0].el) ? notes[0].el.offsetWidth : 0;
    runwayCache = Math.max(0, w * 0.82 - nw / 2);
    return runwayCache;
  }

  function spawnNotes(t0) {
    clearNotes();
    var seq = ROUNDS[roundIdx].seq;
    seq.forEach(function (key, i) {
      var ins = BY_KEY[key];
      var el = document.createElement('span');
      el.className = 'note';
      el.dataset.lane = ins.lane;
      el.textContent = ins.ono;
      el.style.visibility = 'hidden';
      laneEls[ins.lane].appendChild(el);
      notes.push({ key: key, laneIdx: ins.lane, time: t0 + LEAD_IN + i * GAP, el: el, judged: false, missed: false, dead: false });
    });
  }

  function removeNote(n) {
    if (n.dead) return;
    n.dead = true;
    if (n.el.parentNode) n.el.remove();
  }

  function burstNote(n, x) {
    n.el.style.setProperty('--bx', x.toFixed(1) + 'px');
    n.el.classList.add('is-burst');
    later(function () { removeNote(n); }, 460);
  }

  /* rAF 渲染：位置全部由音频时钟推导（B1） */
  function tick() {
    if (phase !== 'demo' && phase !== 'play' && phase !== 'finale') { rafId = null; return; }
    var now;
    try { now = audio.ctx.currentTime; } catch (e) { rafId = null; return; }

    var run = runway();
    if (run != null) {
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        if (n.dead) continue;
        var dt = now - n.time;                 /* <0：未到判定线 */
        var prog = 1 + dt / TRAVEL;            /* 0 出生，1 抵线 */
        if (prog < 0) { n.el.style.visibility = 'hidden'; continue; }
        n.el.style.visibility = 'visible';
        var x = prog * run;
        n.el.style.transform = 'translate(' + x.toFixed(1) + 'px, -50%)';

        if (phase === 'play' && !n.judged && !n.missed) {
          n.el.classList.toggle('is-near', dt > -0.6 && dt < 0.2);
          if (dt > GOOD) {                     /* 窗口外：不惩罚，淡出 */
            n.missed = true;
            n.el.classList.add('is-missed');
          }
        }
        if ((n.judged || n.missed) && dt > 1.2) removeNote(n);
        else if (dt > 1.2) removeNote(n);
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  function startTick() {
    if (rafId == null) rafId = requestAnimationFrame(tick);
  }

  /* ---------------- 判定 ---------------- */

  function popJudge(text) {
    judgePop.textContent = text;
    judgePop.classList.remove('is-on');
    void judgePop.offsetWidth;
    judgePop.classList.add('is-on');
  }

  function playInstrument(key,when){if(!BY_KEY[key])return;return audio.play(key,{when:when,overlap:true,maxDur:.48});}
  function onInput(key) {
    if(runtime.isModal())return;
    if (phase !== 'play') return;
    var ins = BY_KEY[key];
    if (!ins) return;

    padHit(key);
    /* 异键尾音快切：新击前收掉其他乐器的余音（锣尾 0.8s 不截会垫进
       下一击鼓/镲，快速演奏时听感即"锣的声音跑到别的键上"）；
       同键连击保留 overlap，滚奏不闷 */
    try { audio.duckExcept(key, 90); } catch (e) { /* 忽略 */ }
    /* overlap：打击乐各击独立发声，不停上一击——
       否则快速连击会把上一击的尾音硬切，节奏听感发闷。
       maxDur 0.8 与示范音一致：锣全尾 1.7s 不截短会在第二三轮
       盖住后续鼓/镲（听感即"键位和声音对不上"），示范截短玩家也截短 */
    try { playInstrument(key); } catch (e) { /* 忽略 */ }

    var now = audio.ctx.currentTime;
    var best = null, bestAbs = Infinity;
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      if (n.judged || n.missed || n.key !== key) continue;
      var a = Math.abs(now - n.time);
      if (a <= GOOD && a < bestAbs) { best = n; bestAbs = a; }
    }
    if (!best) return;                        /* 错音 / 空击：不判定不惩罚（B3） */

    best.judged = true;
    hits++;
    var run = runway() || 0;
    burstNote(best, run);
    popJudge(bestAbs <= PERFECT ? '正拍' : '跟上');
    hitTally.textContent = '已跟上 ' + hits + ' / ' + ROUNDS[roundIdx].seq.length + ' 拍';
  }

  document.addEventListener('keydown', function (e) {
    if(runtime.isModal()||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,textarea'))return;
    if (e.repeat) return;
    if (phase === 'narr') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        narrAdvance();
      }
      return;
    }
    var key = KEYS[e.code];
    if (!key) return;
    e.preventDefault();
    onInput(key);
  });

  window.addEventListener('resize', function () { runwayCache = null; });

  /* ---------------- 关卡流程 ---------------- */

  /* 开场引子：有上游 handoff 时用其 lastCue 承接第三幕（docs/act-seam.md） */
  function introText() {
    if (inbound.fresh) {
      return '黄土高原上，安塞腰鼓正敲得热烈。听鼓声、辨节奏，跟着鼓队一同奏响山河！';
    }
    var cue = (inbound.lastCue && inbound.lastCue.label) || '上一程的余响';
    var line = inbound.line ? inbound.line.replace(/。?\s*$/, '') + '。' : '';
    return line + '声谱翻过一页，烟火余响化作山河鼓点。远处，鼓队已经开始应和。';
  }

  function enterIntro() {
    introEyebrow.textContent = '一曲入长安';
    introTitle.textContent = '第四幕 · 山河应和';
    hintEl.textContent = introText();
    SG.setRibbonLabel(btnJoin, finaleDirect ? '奏响山河齐鸣' : '加入鼓队');
    setStage('intro');
  }

  function enterBrief() {
    var r = ROUNDS[roundIdx];
    introEyebrow.textContent = '第四幕 · 山河应和';
    introTitle.textContent = r.name;
    hintEl.textContent = r.task;
    SG.setRibbonLabel(btnJoin, '开始跟奏');
    setStage('brief');
  }

  function onJoin() {
    /* 必须在手势的同步栈里解锁 AudioContext */
    try { audio.unlock(); } catch (e) { /* 忽略 */ }
    if (phase === 'intro') {
      if (finaleDirect) { startFinale(); return; }
      try { audio.play('drum-dong'); } catch (e) { /* 忽略 */ }
      showNarration();                      /* 先听守谱人两句，再进第一轮（E2） */
    } else if (phase === 'brief') {
      runDemo();
    }
  }

  function startRound(i) {
    roundIdx = i;Journey.saveAct('act4',{round:i});
    clearTimers();
    clearNotes();
    enterBrief();
  }

  function onRoundStart() {
    try { audio.unlock(); } catch (e) { /* 忽略 */ }
    runDemo();
  }

  /* 示范（B4）：按序列发声 + 轨道预演，间隔 550ms */
  function runDemo() {
    clearTimers();
    clearNotes();
    audio.stopAll(40);
    runwayCache = null;
    roundActions.hidden = true;
    setStage('demo');
    roundName.textContent = ROUNDS[roundIdx].name;
    hitTally.textContent = '示范中 · 听鼓声，看音符走到金线';

    var t0 = audio.ctx.currentTime + 0.12;
    spawnNotes(t0);
    notes.forEach(function (n) {
      /* maxDur 截短音尾：示范间隔 550ms，若不截短，
         鼓尾 0.9s / 锣尾 1.7s 会与后续音符叠成一团 */
      try { playInstrument(n.key,n.time); } catch (e) { /* 忽略 */ }
      later(function () { padHit(n.key); }, (n.time - audio.ctx.currentTime) * 1000);
    });
    startTick();

    var last = notes[notes.length - 1];
    later(startPlay, (last.time + 1.0 - audio.ctx.currentTime) * 1000);
  }

  /* 跟奏：判定开启，音符由玩家击打 */
  function startPlay() {
    if (phase !== 'demo') return;
    clearTimers();
    clearNotes();
    audio.stopAll(40);
    runwayCache = null;
    setStage('play');
    roundName.textContent = ROUNDS[roundIdx].name;
    hits = 0;
    hitTally.textContent = '已跟上 0 / ' + ROUNDS[roundIdx].seq.length + ' 拍';

    var t0 = audio.ctx.currentTime + 0.12;
    spawnNotes(t0);
    startTick();
    say('轮到你了：J = 腰鼓 · K = 锣 · L = 镲，或点击下方乐器。', 3600);

    var last = notes[notes.length - 1];
    later(showResult, (last.time + 0.9 - audio.ctx.currentTime) * 1000);
  }

  function showResult() {
    if (phase !== 'play') return;
    clearNotes();
    setStage('result');
    var r = ROUNDS[roundIdx],total=r.seq.length,passed=hits>=Math.ceil(total*.5);
    var checkpoint=Journey.read().checkpoints.act4||{},scores=checkpoint.scores||{};
    scores[roundIdx]={hits:hits,total:total,passed:passed};
    Journey.saveAct('act4',{round:roundIdx,scores:scores});
    if(passed){rackLight(roundIdx);Journey.collect('mountain',roundIdx);}
    btnNextRound.disabled=!passed;
    resultLine.textContent=passed ? '第'+(roundIdx+1)+'轮完成 · 跟上 '+hits+' / '+total+' 拍。' : '这一轮跟上 '+hits+' / '+total+' 拍。再听一次示范，音符到金线时按对应乐器；跟上一半即可继续。';
    SG.setRibbonLabel(btnReplayRound, '重听当前轮示范');
    SG.setRibbonLabel(btnNextRound, r.nextLabel);
    roundActions.hidden = passed;
    if (passed) {
      resultLine.textContent += roundIdx < ROUNDS.length - 1 ? ' 下一轮即将开始…' : ' 群鼓将起…';
      later(onNextRound, 2000);
    } else {
      try { btnReplayRound.focus(); } catch (e) { /* 忽略 */ }
    }
  }

  function onNextRound() {
    if (phase !== 'result'||btnNextRound.disabled) return;          /* 防双击连跳两轮 */
    if (roundIdx < ROUNDS.length - 1) { startRound(roundIdx + 1); runDemo(); }
    else startFinale();
  }

  /* 五秒成品鼓乐结束后，收录第四卡并点亮声纹。 */
  function startFinale() {
    clearTimers();
    clearNotes();
    audio.stopAll(40);
    runwayCache = null;
    setStage('finale');
    roundName.textContent = ROUNDS[2].name;

    var t0 = audio.ctx.currentTime + 0.08;
    var voice = audio.play('ansai-finale', { when: t0, maxDur: 5 });
    later(completeAct, (t0 + voice.duration - audio.ctx.currentTime) * 1000);
  }

  function buildCardRecord() {
    return {
      id: 'card-4',
      title: '山河应和',
      chapter: 4,
      clips: [
        { key: 'drum-dong', label: '腰鼓 · 咚', order: 1 },
        { key: 'gong-dang', label: '锣 · 当', order: 2 },
        { key: 'cymbal-qiang', label: '镲 · 锵', order: 3 },
        { key: 'ansai-finale', label: '群鼓齐奏', order: 4 }
      ],
      sample: { key: 'drum-dong', note: '腰鼓单击短采样，供终章音乐混音' },
      collectedAt: new Date().toISOString()
    };
  }

  function completeAct() {
    if (!Progress.read().cards['4']) Progress.complete(4, buildCardRecord());
    audio.cue('bell', 0.85, 1.6);
    RACK.forEach(function(_,i){rackLight(i);});
    setStage('collected');
    Array.prototype.forEach.call(ccClips.children, function (li) { li.classList.add('is-lit'); });
    collectedLayer.setAttribute('aria-hidden', 'false');
    say('山河应和，挑战完成！第四道主声纹已在声谱上亮起。', 3200);
    try { collectedActions.querySelector('button').focus(); } catch (e) { /* 忽略 */ }
  }

  function onReturnHome() {
    /* 真实跳转：先把本幕产出写进接缝，再进终章（C3） */
    Seam.depart({
      from: 'act4', to: 'finale',
      cards: ['mountain-drum', 'mountain-gong', 'mountain-cymbal', 'mountain-ensemble'],
      marks: [1, 2, 3, 4],
      lastCue: { key: 'ansai-finale', label: '群鼓齐鸣' },
      venue: '山梁',
      line: '一声腰鼓，响彻山河。'
    });
    document.dispatchEvent(new CustomEvent('changan:act-end', {
      bubbles: true,
      detail: { from: 4, to: 5 }
    }));
    var tl = document.getElementById('transition-layer');
    if (tl) tl.classList.add('is-on');
    setTimeout(function () { Journey.go('finale'); }, 420);
  }

  /* ---------------- 交互音效（F：序章同源 wav） ---------------- */

  function bindCues() {
    document.addEventListener('pointerover', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.ribbon-button') : null;
      if (b && !b.disabled && !b._cued) { b._cued = true; audio.cue('hover', 0.14, 0.4); }
    });
    document.addEventListener('pointerout', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.ribbon-button') : null;
      if (b) b._cued = false;
    });
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.ribbon-button') : null;
      if (b && !b.disabled) audio.cue('click', 0.4, 0.5);
    });
  }

  /* ---------------- 静音 ---------------- */

  var muted = Journey.read().muted;
  function toggleMute() {
    muted = !Journey.read().muted;
    try { audio.setMuted(muted); } catch (e) { /* 忽略 */ }
    soundToggle.setAttribute('aria-pressed', muted ? 'true' : 'false');
    soundToggle.setAttribute('aria-label', muted ? '开启声音' : '静音');
    soundToggle.querySelector('.icon').src = SG.svg(muted ? 'icon-sound-off' : 'icon-sound-on');
  }

  /* ---------------- 构建 ---------------- */

  function buildButtons() {
    s1Actions.innerHTML = SG.ribbonHTML('加入鼓队');
    btnJoin = s1Actions.querySelector('button');
    SG.bindRibbon(btnJoin);
    btnJoin.addEventListener('click', onJoin);

    roundActions.innerHTML = SG.ribbonHTML('重听当前轮示范') + SG.ribbonHTML('挑战下一段');
    btnReplayRound = roundActions.querySelectorAll('button')[0];
    btnNextRound = roundActions.querySelectorAll('button')[1];
    SG.bindRibbon(btnReplayRound);
    btnNextRound.hidden = true;
    SG.bindRibbon(btnNextRound);
    btnReplayRound.addEventListener('click', runDemo);
    btnNextRound.addEventListener('click', onNextRound);

    replayDemoBtn.addEventListener('click', runDemo);

    collectedActions.innerHTML = SG.ribbonHTML('再听一次山河齐鸣') + SG.ribbonHTML('重返长安') +
      '<button type="button" class="text-action replay-act">再奏一次</button>';
    var btnAgain = collectedActions.querySelectorAll('.ribbon-button')[0];
    var btnHome = collectedActions.querySelectorAll('.ribbon-button')[1];
    SG.bindRibbon(btnAgain);
    SG.bindRibbon(btnHome);
    btnAgain.addEventListener('click', startFinale);
    btnHome.addEventListener('click', onReturnHome);
    var btnReplayAct = collectedActions.querySelector('.replay-act');
    if (btnReplayAct) btnReplayAct.addEventListener('click', function () {
      Progress.resetAct(4);
      Journey.go('act4');
    });

    soundToggle.appendChild(SG.img('utility-frame-default', 'frame'));
    soundToggle.appendChild(SG.img('utility-frame-hover', 'frame f-hov'));
    soundToggle.appendChild(SG.img('utility-frame-focus', 'frame f-foc'));
    soundToggle.appendChild(SG.img(muted ? 'icon-sound-off' : 'icon-sound-on', 'icon'));soundToggle.setAttribute('aria-pressed',String(muted));soundToggle.setAttribute('aria-label',muted?'开启声音':'静音');
    soundToggle.addEventListener('click', toggleMute);

    if (narrNext) narrNext.addEventListener('click', narrAdvance);
  }

  /* ---------------- 通用操作（从头开始 / 全屏） ---------------- */

  function bindTools() {
    var btnReset = document.getElementById('btn-reset-run');
    var btnFull = document.getElementById('btn-fullscreen');
    if (btnReset) btnReset.addEventListener('click', runtime.openPause);
    if (btnFull) {
      btnFull.disabled = !stageEl.requestFullscreen;
      btnFull.addEventListener('click', function () {
        GameViews.fullscreen().catch(function(){});
      });
    }
  }

  /* ---------------- 收录页回听（对齐一二幕演示 folio） ---------------- */

  var REPLAY_KEYS = ['drum-dong', 'gong-dang', 'cymbal-qiang', 'ansai-finale'];

  function buildReplayClips() {
    if (!ccClips) return;
    Array.prototype.forEach.call(ccClips.children, function (li, idx) {
      var label = li.textContent.trim();
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-clip';
      btn.textContent = label;
      btn.setAttribute('aria-label', label + '，点击回听');
      btn.addEventListener('click', function () {
        try {
          audio.play(REPLAY_KEYS[idx], { overlap: true, maxDur: idx < 3 ? 0.8 : undefined });
        } catch (e) { /* 忽略 */ }
      });
      li.innerHTML = '';
      li.appendChild(btn);
    });
  }

  /* ---------------- 收录槽位条 rack（对齐一二幕演示） ---------------- */

  var RACK = [
    { key: 'drum-dong',    name: '腰鼓' },
    { key: 'gong-dang',    name: '锣' },
    { key: 'cymbal-qiang', name: '镲' },{ key:'ansai-finale', name:'群鼓齐奏' }
  ];

  function buildRack() {
    var slots = document.getElementById('rack-slots');
    var count = document.getElementById('rack-count');
    if (!slots) return;
    slots.innerHTML = '';
    RACK.forEach(function (r) {
      var d = document.createElement('div');
      d.className = 'rack-slot';
      d.dataset.position = String(RACK.indexOf(r) + 1).padStart(2,'0');
      d.dataset.key = r.key;
      d.innerHTML = '<img src="' + SG.svg('sound-slot-empty') + '" alt=""><span>未收录</span>';
      slots.appendChild(d);
    });
    if (count) count.textContent = '已收录 0 / ' + RACK.length;
  }

  /* roundIdx 完成时点亮对应槽；0=腰鼓 1=锣 2=镲（三轮游戏对应三槽） */
  function rackLight(i) {
    var slots = document.getElementById('rack-slots');
    var count = document.getElementById('rack-count');
    if (!slots || !RACK[i]) return;
    var node = slots.querySelector('[data-key="' + RACK[i].key + '"]');
    if (!node || node.classList.contains('owned')) return;
    node.classList.add('owned', 'fresh');
    node.innerHTML = '<img src="' + SG.svg('soundmark-04-activated') + '" alt=""><span>' + RACK[i].name + '</span>';
    if (count) count.textContent = '已收录 ' + slots.querySelectorAll('.owned').length + ' / ' + RACK.length;
  }

  /* ---------------- 启动 ---------------- */

  function boot() {
    buildMarks();
    buildRack();
    buildPads();
    buildButtons();
    bindCues();   /* 事件委托挂在 document 上，只需一次 */
    bindTools();
    buildReplayClips();
    /* 长安声谱：已收卡回听 */
    if (window.Changan && window.Changan.Folio) {
      window.Changan.Folio.setReplay(4, function (idx) {
        var keys = ['drum-dong', 'gong-dang', 'cymbal-qiang', 'ansai-finale'];
        try { if (keys[idx]) audio.play(keys[idx], { overlap: true, maxDur: idx < 3 ? 0.8 : undefined }); } catch (e) { /* 忽略 */ }
      });
    }
    try { audio.preloadCues(['hover', 'click', 'advance', 'bell']); } catch (e) { /* 忽略 */ }

    SG.preload([
      'soundmark-04-dormant', 'soundmark-04-available', 'soundmark-04-activated', 'soundmark-04-collected',
      'utility-frame-hover', 'utility-frame-focus',
      'primary-hover-left', 'primary-hover-center', 'primary-hover-right',
      'primary-pressed-left', 'primary-pressed-center', 'primary-pressed-right',
      'primary-focus-left', 'primary-focus-center', 'primary-focus-right'
    ]);

    /* 先取参：reset 分支的 replaceState 会改写 query */
    var qStage = Progress.param('stage');
    var qFrom = Progress.param('from');

    if (Progress.param('reset') === '1') {
      Progress.reset();
      Seam.clear();
      if (window.history && history.replaceState) {
        history.replaceState(null, '', location.pathname);
      }
    }

    /* 接缝调试：?from=act3 注入假第三幕 handoff，验收开场引子 */
    if (qFrom === 'act3') {
      Seam.depart({
        from: 'act3', to: 'act4',
        cards: ['kitchen-pat', 'kitchen-boil', 'kitchen-bowl', 'kitchen-oil'],
        marks: [1, 2, 3],
        lastCue: { key: 'hot-oil', label: '热油泼辣' },
        venue: '灶房', line: '四声烟火，归位成一碗面的次序。'
      });
    }
    inbound = Seam.arrive('act4');
    upstreamMarks = inbound.fresh ? [] : inbound.marks.slice();

    var state = Progress.read();

    if (qStage === 'finale') {
      finaleDirect = true;
      enterIntro();
      return;
    }

    if (qStage === 'round1' || qStage === 'round2' || qStage === 'round3') {
      roundIdx = parseInt(qStage.slice(-1), 10) - 1;
      enterBrief();
      return;
    }

    if (state.cards['4']) {
      RACK.forEach(function(_,i){rackLight(i);});setStage('collected');
      Array.prototype.forEach.call(ccClips.children, function (li) { li.classList.add('is-lit'); });
      collectedLayer.setAttribute('aria-hidden', 'false');
      return;
    }

    var checkpoint=Journey.read().checkpoints.act4;
    if(checkpoint?.round!=null){Object.keys(checkpoint.scores||{}).forEach(function(i){if(checkpoint.scores[i].passed)rackLight(+i);});startRound(checkpoint.round);}else{enterIntro();showNarration();}
  }

  /* 调试接口：供自动化验收 */
  window.__act4 = {
    phase: function () { return phase; },
    clock: function () { try { return audio.ctx.currentTime; } catch (e) { return -1; } },
    ctxState: function () { try { return audio.ctx.state; } catch (e) { return 'none'; } },
    round: function () { return roundIdx; },
    hits: function () { return hits; },
    voices: function () { return audio._voices.length; },
    recordings: function(){return Object.keys(audio._decoded);},
    soundLog: function(){return (audio.history||[]).slice();},
    cueBuf: function (k) { return !!(audio._cueBuf && audio._cueBuf[k]); },
    cueCount: function () { return audio._cueCount || 0; },
    unlock: function () { return audio.unlock(); },
    cueBufs: function () { return Object.keys(audio._cueBuf || {}); },
    total: function () { return ROUNDS[roundIdx] ? ROUNDS[roundIdx].seq.length : 0; },
    notesAlive: function () { return notes.filter(function (n) { return !n.dead; }).length; },
    startFinale: startFinale,
    completeAct: completeAct
  };

  runtime.setPause(function(){if(['demo','play','finale','result'].includes(phase)){clearTimers();clearNotes();if(rafId)cancelAnimationFrame(rafId);audio.stopAll();if(phase==='finale'){startRound(2);}else enterBrief();say('已暂歇。准备好后，点击开始跟奏，重听本轮示范。',4500);}});
  function startLoaded(){audio.load('assets/act-audio/audio.json').then(function(){if(!runtime.isDisposed())boot();}).catch(function(e){if(e.name!=='AbortError')runtime.error(startLoaded);});}
  startLoaded();
})();

return runtime.dispose;
};
