window.mountAct3=function(scope){
const runtime=createActRuntime(scope,'act3');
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
   input.js —— SortController
   桌面：Pointer Events 拖拽（swap 换位）
   触屏：点选 → 点目标 两步换位
   键盘：方向键移动焦点，Shift+方向键换位，空格/回车试听
   ============================================================ */
(function () {
  'use strict';

  var W = window.Changan = window.Changan || {};
  var THRESHOLD = 7;

  function SortController(grid, opts) {
    this.grid = grid;
    this.opts = opts || {};
    this.pending = null;
    this.ghost = null;
    this.dropCell = null;
    this.selected = null;
    this._move = this._onMove.bind(this);
    this._up = this._onUp.bind(this);

    grid.addEventListener('pointerdown', this._onDown.bind(this));
    grid.addEventListener('keydown', this._onKey.bind(this));
    /* 点击已在 pointerup 里处理，这里吞掉原生 click 防止重复触发 */
    grid.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.sound-card')) e.preventDefault();
    });
  }

  var P = SortController.prototype;

  P._cells = function () {
    return Array.prototype.slice.call(this.grid.children);
  };

  P._idxOf = function (el) {
    return this._cells().indexOf(el);
  };

  P.focusAt = function (i) {
    var cells = this._cells();
    var cell = cells[(i + cells.length) % cells.length];
    if (!cell) return;
    var card = cell.querySelector('.sound-card');
    if (card) card.focus();
  };

  P.clearSelection = function () {
    this.selected = null;
    if (this.opts.onSelect) this.opts.onSelect(null);
  };

  P._onDown = function (e) {
    if (this.opts.canInteract && !this.opts.canInteract()) return;
    if (e.button !== undefined && e.button !== 0) return;

    var card = e.target.closest ? e.target.closest('.sound-card') : null;
    if (!card || card.disabled) return;
    var cell = card.closest('.sort-cell');
    if (!cell) return;

    this.pending = {
      card: card,
      cell: cell,
      idx: this._idxOf(cell),
      x: e.clientX,
      y: e.clientY,
      touch: e.pointerType === 'touch'
    };

    try { card.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    window.addEventListener('pointermove', this._move);
    window.addEventListener('pointerup', this._up);
    window.addEventListener('pointercancel', this._up);
  };

  P._onMove = function (e) {
    var p = this.pending;
    if (!p) return;

    if (!this.ghost) {
      var far = Math.abs(e.clientX - p.x) > THRESHOLD || Math.abs(e.clientY - p.y) > THRESHOLD;
      if (!far) return;
      if (p.touch) return;           /* 触屏不拖拽，交给两步点选 */
      this._startGhost();
    }

    var stageRect=this.grid.closest('.stage').getBoundingClientRect();var x = e.clientX - this.ghost.dx-stageRect.left;
    var y = e.clientY - this.ghost.dy-stageRect.top;
    this.ghost.el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(1.04)';
    this._updateDrop(e.clientX, e.clientY);
  };

  P._startGhost = function () {
    var p = this.pending;
    var rect = p.card.getBoundingClientRect();
    var g = p.card.cloneNode(true);
    g.classList.add('drag-ghost');
    g.removeAttribute('aria-label');
    g.style.left = '0px';
    g.style.top = '0px';
    g.style.width = rect.width + 'px';
    g.style.height = rect.height + 'px';
    this.grid.closest('.stage').appendChild(g);

    p.card.classList.add('is-dragging');
    this.ghost = { el: g, dx: p.x - rect.left, dy: p.y - rect.top };
  };

  P._endGhost = function () {
    if (!this.ghost) return;
    if (this.ghost.el.parentNode) this.ghost.el.parentNode.removeChild(this.ghost.el);
    this.ghost = null;
    if (this.pending) this.pending.card.classList.remove('is-dragging');
    this._clearDrop();
  };

  P._updateDrop = function (x, y) {
    var el = document.elementFromPoint(x, y);
    var cell = el && el.closest ? el.closest('.sort-cell') : null;
    if (cell === this.dropCell) return;
    if (this.dropCell) this.dropCell.classList.remove('is-drop');
    this.dropCell = cell;
    if (cell) cell.classList.add('is-drop');
  };

  P._clearDrop = function () {
    if (this.dropCell) this.dropCell.classList.remove('is-drop');
    this.dropCell = null;
  };

  P._hitCell = function (x, y) {
    var el = document.elementFromPoint(x, y);
    return el && el.closest ? el.closest('.sort-cell') : null;
  };

  P._detach = function () {
    window.removeEventListener('pointermove', this._move);
    window.removeEventListener('pointerup', this._up);
    window.removeEventListener('pointercancel', this._up);
  };

  P._onUp = function (e) {
    var p = this.pending;
    if (!p) return;
    this._detach();

    if (e.type === 'pointercancel') {
      this._endGhost();
      this.pending = null;
      return;
    }

    if (this.ghost) {
      var target = this._hitCell(e.clientX, e.clientY);
      var to = target ? this._idxOf(target) : -1;
      this._endGhost();
      this.pending = null;
      if (to >= 0 && to !== p.idx) {
        this.clearSelection();
        this.opts.onSwap(p.idx, to);
      }
      return;
    }

    var moved = Math.abs(e.clientX - p.x) > THRESHOLD || Math.abs(e.clientY - p.y) > THRESHOLD;
    this.pending = null;
    if (moved) return;

    var key = p.card.dataset.key;
    if (p.touch) {
      this._handleTap(p.idx, key);
    } else if (this.opts.onActivate) {
      this.opts.onActivate(key);
    }
  };

  /* 触屏：第一次点=选中并试听，点同一张=取消，点另一张=换位 */
  P._handleTap = function (idx, key) {
    if (this.selected === idx) {
      this.clearSelection();
      if (this.opts.onActivate) this.opts.onActivate(key);
      return;
    }
    if (this.selected === null) {
      this.selected = idx;
      if (this.opts.onSelect) this.opts.onSelect(key);
      if (this.opts.onActivate) this.opts.onActivate(key);
      return;
    }
    var from = this.selected;
    this.clearSelection();
    if (from !== idx) this.opts.onSwap(from, idx);
    if (this.opts.onActivate) this.opts.onActivate(key);
  };

  P._onKey = function (e) {
    if (this.opts.canInteract && !this.opts.canInteract()) return;
    var card = e.target.closest ? e.target.closest('.sound-card') : null;
    if (!card) return;
    var idx = this._idxOf(card.closest('.sort-cell'));
    var n = this._cells().length;

    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      var d = e.key === 'ArrowRight' ? 1 : -1;
      if (e.shiftKey) {
        var to = (idx + d + n) % n;
        this.clearSelection();
        this.opts.onSwap(idx, to);
        this.focusAt(to);
      } else {
        this.focusAt(idx + d);
      }
      return;
    }

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (this.opts.onActivate) this.opts.onActivate(card.dataset.key);
    }
  };

  W.SortController = SortController;
})();

/* ============================================================
   act3/main.js —— 第三幕「烟火成拍」控制器
   状态：boot → s1 → cards ⇄ judging → collected → act4
   ============================================================ */
(function () {
  'use strict';

  var SG = window.Changan.SG;
  var Progress = window.Changan.progress;
  var Seam = window.Changan.Seam;
  var AudioBank = window.Changan.AudioBank;
  var SortController = window.Changan.SortController;

  /* glyph：卡面代号（声卡1–4，不剧透声音内容）；name：真实名称，仅通关后揭示 */
  var SOUNDS = [
    { key: 'clap-dough', glyph: '声卡1', name: '扯面拍案' },
    { key: 'boil-water', glyph: '声卡2', name: '下面入锅' },
    { key: 'ladle-bowl', glyph: '声卡3', name: '捞面入碗' },
    { key: 'hot-oil',    glyph: '声卡4', name: '热油泼辣' }
  ];
  var CORRECT = ['clap-dough', 'boil-water', 'ladle-bowl', 'hot-oil'];
  var ORDINAL = ['一', '二', '三', '四'];
  var BY_KEY = {};
  SOUNDS.forEach(function (s) { BY_KEY[s.key] = s; });

  /* ---------------- 承接段（幕间接缝 · 见 docs/act-seam.md） ----------------
     第三幕的剧情位置是「接第二幕结尾」。第二幕尚未上传，
     故这里只留配置与回退句：第二幕定稿后只改 INBOUND，不动逻辑。 */
  var INBOUND = {
    /* 回退句：直接打开 / 课堂演示（?from=demo）/ 上游缺失。
       「门帘」意象呼应一二幕演示的第三幕预告：门帘之后，案板与灶火奏起新的节拍。 */
    fallback: '灶间的火还没熄。你掀开面馆的门帘，循着上一程听见的那点余响走了进去。',
    /* 第二幕到位后的模板：{venue} {cue} {line} 由 handoff 填充 */
    fromAct2: '{line}{venue}的「{cue}」还没散去。掀开面馆的门帘，灶间的火已经烧起来了。'
  };

  function carryText(inb) {
    if (inb.fresh) return INBOUND.fallback;
    var cue = (inb.lastCue && inb.lastCue.label) || '上一程的余响';
    var venue = inb.venue || '来路';
    var line = inb.line ? inb.line.replace(/。?\s*$/, '') + '。' : '';
    return INBOUND.fromAct2
      .replace('{line}', line)
      .replace('{venue}', venue)
      .replace('{cue}', cue);
  }

  var stageEl = document.getElementById('stage');
  var gridEl = document.getElementById('sort-grid');
  var marksEl = document.getElementById('marks');
  var toastEl = document.getElementById('toast');
  var hintEl = document.getElementById('task-hint');
  var carryEl = document.getElementById('carry-line');
  var marksNote = document.getElementById('marks-note');
  var narrLine = document.getElementById('narr-line');
  var narrCount = document.getElementById('narr-count');
  var narrNext = document.getElementById('narr-next');
  var sortSub = document.querySelector('.sort-sub');
  var s1Actions = document.getElementById('s1-actions');
  var gridActions = document.getElementById('grid-actions');
  var collectedActions = document.getElementById('collected-actions');
  var collectedLayer = document.getElementById('collected-layer');
  var ccClips = document.getElementById('cc-clips');
  var soundToggle = document.getElementById('sound-toggle');

  var audio = new AudioBank();
  var REDUCED = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  

  var cells = {};
  var cards = {};
  var order = CORRECT.slice();
  var stageName = 'boot';
  var upstreamMarks = [];      /* 上游（handoff）真实收到的声纹，与本地存档取并集 */
  var playingKey = null;
  var playTimer = null;
  var busy = false;
  var btnStart = null;
  var btnSubmit = null;
  var btnNext = null;

  /* ---------------- 守谱人画外音（E1） ---------------- */

  var NARRS = [
    '灶间有四声。缺一声，这碗面就成不了席。',
    '声音同食材一样，有先来后到——乱了次序，烟火便不成戏。',
    '听清楚它们，排回去。我便把这声烟火，记进你的声谱。'
  ];
  var narrIdx = 0;
  var narrTimer = null;
  var narrTyping = false;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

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

  function showNarration() {
    narrIdx = 0;
    setStage('narr');
    typeNarr();
    try { narrNext.focus(); } catch (e) { /* 忽略 */ }
  }

  function typeNarr() {
    var text = NARRS[narrIdx];
    /* 无障碍：系统要求减少动效时整句直出 */
    if (REDUCED) {
      narrLine.textContent = text;
      narrCount.textContent = pad2(narrIdx + 1) + ' / ' + pad2(NARRS.length);
      finishNarrType();
      return;
    }
    narrTyping = true;
    narrLine.classList.add('is-typing');
    narrLine.textContent = '';
    narrCount.textContent = pad2(narrIdx + 1) + ' / ' + pad2(NARRS.length);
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
    narrLine.textContent = NARRS[narrIdx];
    narrLine.classList.remove('is-typing');
  }

  function narrAdvance() {
    if (stageName !== 'narr') return;
    if (narrTyping) { finishNarrType(); return; }   /* 未打完先补全，再点才推进 */
    audio.cue('advance', 0.32, 0.6);
    if (narrIdx < NARRS.length - 1) {
      narrIdx++;
      typeNarr();
    } else {
      finishNarrType();
      startCards();
    }
  }

  /* ---------------- 文案 ---------------- */

  function say(text, ms) {
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    clearTimeout(say._t);
    say._t = setTimeout(function () { toastEl.classList.remove('is-on'); }, ms || 2800);
  }

  function syncCopy() {
    if (stageName === 'cards' || stageName === 'judging') {
      hintEl.textContent = '四段烟火声已散在案上。先听一听，再按制作顺序把它们排回原位。';
    } else if (stageName === 's1') {
      hintEl.textContent = '一碗油泼面，从案板到灶台，声声有序。四段烟火声被打乱了顺序。听一听，将它们重新排列吧。';
    } else if (stageName === 'collected') {
      hintEl.textContent = '四声归位，第三道主声纹已在声谱上亮起。';
    }
  }

  /* ---------------- 构建 ---------------- */

  function buildCards() {
    SOUNDS.forEach(function (s) {
      var cell = document.createElement('div');
      cell.className = 'sort-cell';
      cell.dataset.key = s.key;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-card';
      btn.dataset.key = s.key;
      btn.setAttribute('aria-label', '声卡 ' + s.glyph + '，点击试听');

      var art = SG.img('sound-card-default', 'card-art');

      var copy = document.createElement('span');
      copy.className = 'card-copy';
      var title = document.createElement('span');
      title.className = 'card-title';
      title.textContent = s.glyph;
      var desc = document.createElement('span');
      desc.className = 'card-desc';
      desc.textContent = '点击试听';
      copy.appendChild(title);
      copy.appendChild(desc);

      var play = SG.img('play-small', 'card-play');

      btn.appendChild(art);
      btn.appendChild(copy);
      btn.appendChild(play);

      var slot = document.createElement('div');
      slot.className = 'cell-slot';
      var slotImg = SG.img('sound-slot-empty');
      slot.appendChild(slotImg);
      var ord = document.createElement('span');
      ord.className = 'slot-ord';
      slot.appendChild(ord);

      cell.appendChild(btn);
      cell.appendChild(slot);

      cells[s.key] = cell;
      cards[s.key] = btn;
    });
  }

  function layout() {
    var activeKey = document.activeElement && document.activeElement.dataset
      ? document.activeElement.dataset.key : null;
    gridEl.innerHTML = '';
    order.forEach(function (key, i) {
      var cell = cells[key];
      cell.querySelector('.slot-ord').textContent = ORDINAL[i];
      gridEl.appendChild(cell);
    });
    if (activeKey && cards[activeKey]) cards[activeKey].focus();
  }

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
    var unlocked = Progress.read().unlocked;
    var hasPending = false;
    for (var i = 1; i <= 4; i++) {
      var node = marksEl.querySelector('[data-mark="' + i + '"]');
      if (!node) continue;
      var state;
      if (i === 3) {
        state = stageName === 'replay' ? 'activated'
          : (stageName === 'collected' ? 'collected' : 'available');
      } else {
        var got = unlocked.indexOf(i) >= 0 || upstreamMarks.indexOf(i) >= 0;
        if (got) {
          state = 'collected';
        } else {
          /* 未实装幕：dormant 底板 + is-pending 弱化，不谎报「已收」 */
          state = 'dormant';
          hasPending = i <= 2;
        }
      }
      node.querySelector('img').src = SG.svg('soundmark-0' + i + '-' + state);
      node.classList.toggle('is-current', i === 3 && state === 'available');
      /* is-pending 只用于前两道：上游未实装；第 4 道是下游（第四幕）的常态 dormant */
      node.classList.toggle('is-pending', i <= 2 && state === 'dormant');
      node.setAttribute('aria-label',
        '第' + i + '道声纹' + (i <= 2 && state === 'dormant' ? ' · 待第一、二幕补齐' : ''));
    }
    if (marksNote) marksNote.hidden = !hasPending;
  }

  function buildButtons() {
    s1Actions.innerHTML = SG.ribbonHTML('开始听声');
    btnStart = s1Actions.querySelector('button');
    SG.bindRibbon(btnStart);
    btnStart.addEventListener('click', onStart);

    gridActions.innerHTML = SG.ribbonHTML('确认声音顺序');
    btnSubmit = gridActions.querySelector('button');
    SG.bindRibbon(btnSubmit);
    btnSubmit.addEventListener('click', onSubmit);

    collectedActions.innerHTML = SG.ribbonHTML('循鼓入山') +
      '<button type="button" class="text-action replay-act">重新排一次</button>';
    btnNext = collectedActions.querySelector('.ribbon-button');
    SG.bindRibbon(btnNext);
    btnNext.addEventListener('click', onNext);
    var btnReplayAct = collectedActions.querySelector('.replay-act');
    if (btnReplayAct) btnReplayAct.addEventListener('click', function () {
      Progress.resetAct(3);
      Journey.go('act3');
    });

    soundToggle.appendChild(SG.img('utility-frame-default', 'frame'));
    soundToggle.appendChild(SG.img('utility-frame-hover', 'frame f-hov'));
    soundToggle.appendChild(SG.img('utility-frame-focus', 'frame f-foc'));
    soundToggle.appendChild(SG.img(muted ? 'icon-sound-off' : 'icon-sound-on', 'icon'));soundToggle.setAttribute('aria-pressed',String(muted));soundToggle.setAttribute('aria-label',muted?'开启声音':'静音');
    soundToggle.addEventListener('click', toggleMute);

    if (narrNext) narrNext.addEventListener('click', narrAdvance);
  }

  function buildCardList() {
    ccClips.innerHTML = '';
    CORRECT.forEach(function (k) {
      var li = document.createElement('li');
      li.textContent = BY_KEY[k].name;
      ccClips.appendChild(li);
    });
  }

  /* ---------------- 收录槽位条 rack（对齐一二幕演示） ---------------- */

  function buildRack() {
    var slots = document.getElementById('rack-slots');
    var count = document.getElementById('rack-count');
    if (!slots) return;
    slots.innerHTML = '';
    SOUNDS.forEach(function (s) {
      var d = document.createElement('div');
      d.className = 'rack-slot';
      d.dataset.position = String(SOUNDS.indexOf(s) + 1).padStart(2,'0');
      d.dataset.key = s.key;
      d.innerHTML = '<img src="' + SG.svg('sound-slot-empty') + '" alt=""><span>未收录</span>';
      slots.appendChild(d);
    });
    if (count) count.textContent = '已收录 0 / 4';
  }

  function rackLight(key) {
    var slots = document.getElementById('rack-slots');
    var count = document.getElementById('rack-count');
    if (!slots) return;
    var node = slots.querySelector('[data-key="' + key + '"]');
    if (!node || node.classList.contains('owned')) return;
    node.classList.add('owned', 'fresh');
    node.innerHTML = '<img src="' + SG.svg('soundmark-03-activated') + '" alt=""><span>' +
      (BY_KEY[key] ? BY_KEY[key].name : '') + '</span>';
    if (count) count.textContent = '已收录 ' + slots.querySelectorAll('.owned').length + ' / 4';
  }

  /* ---------------- 声卡视觉 ---------------- */

  function setCardArt(key, state) {
    var img = cards[key].querySelector('.card-art');
    var next = SG.svg('sound-card-' + state);
    if (img.getAttribute('src') !== next) img.src = next;
  }

  function setSlot(key, state) {
    var img = cells[key].querySelector('.cell-slot img');
    var next = SG.svg('sound-slot-' + state);
    if (img.getAttribute('src') !== next) img.src = next;
  }

  function stopCardVisual(key) {
    if (!key || !cards[key]) return;
    cards[key].classList.remove('is-playing');
    if (stageName === 'cards' || stageName === 'judging') setCardArt(key, 'default');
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

  /* ---------------- 播放 ---------------- */

  function playCard(key) {
    if (busy) return;
    if (playingKey === key) return;      /* 播放中禁止重复触发 */

    if (playingKey) {
      clearTimeout(playTimer);
      stopCardVisual(playingKey);
    }

    playingKey = key;
    cards[key].classList.add('is-playing');
    setCardArt(key, 'hover');

    var handle = null;
    try { handle = audio.play(key); } catch (e) { handle = null; }
    var dur = handle ? handle.duration : 1.2;

    playTimer = setTimeout(function () {
      stopCardVisual(key);
      if (playingKey === key) playingKey = null;
    }, (dur + 0.08) * 1000);
  }

  /* ---------------- 关卡流程 ---------------- */

  /* 各阶段的焦点落点（对齐一二幕演示 focusView） */
  var FOCUS_SEL = {
    intro: '#act-title',
    narr: '#narr-line',
    cards: '#task-hint',
    judging: '#sort-hint',
    replay: '#task-hint',
    collected: '.collected-text h2'
  };

  function setStage(name) {
    stageName = name;
    stageEl.dataset.stage = name;if(name==='cards')Journey.saveAct('act3',{stage:'cards',order:order.slice()});
    renderMarks();
    syncCopy();
    var target = FOCUS_SEL[name] && document.querySelector(FOCUS_SEL[name]);
    if (target) {
      target.tabIndex = -1;
      try { target.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
    }
  }

  function shuffle() {
    var a = CORRECT.slice();
    var guard = 0;
    do {
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      guard++;
    } while (guard < 20 && a.every(function (k, i) { return k === CORRECT[i]; }));
    return a;
  }

  /* 「开始听声」：先进守谱人画外音，读完进排序（E1） */
  function onStart() {
    /* 必须在手势的同步栈里解锁 AudioContext */
    try { audio.unlock(); } catch (e) { /* 忽略 */ }
    showNarration();
  }

  function startCards() {
    order = Journey.read().checkpoints.act3?.order?.length===4 ? Journey.read().checkpoints.act3.order.slice() : shuffle();
    layout();
    SOUNDS.forEach(function (s) {
      setCardArt(s.key, 'default');
      setSlot(s.key, 'empty');
      cards[s.key].disabled = false;
    });
    setStage('cards');
    SG.setRibbonLabel(btnSubmit, '确认声音顺序');
    say('四段烟火声已散在案上。点击声卡试听，再拖到它该在的位置。', 3200);
  }

  function onSubmit() {
    if (busy || stageName !== 'cards') return;
    try { audio.stopAll(40); } catch (e) { /* 忽略 */ }
    if (playingKey) { stopCardVisual(playingKey); playingKey = null; }

    var firstWrong = -1;
    for (var i = 0; i < CORRECT.length; i++) {
      if (order[i] !== CORRECT[i]) { firstWrong = i; break; }
    }

    if (firstWrong >= 0) {
      setStage('judging');
      var hint = order[0] === CORRECT[0]
        ? '第一位已正确 —— 顺序还差一点，再听一听。'
        : '顺序还差一点，再听一听。';
      say(hint, 3000);
      setTimeout(function () {
        if (stageName === 'judging') setStage('cards');
      }, 420);
      return;                             /* 保留当前排列，无惩罚 */
    }

    success();
  }

  function buildCardRecord() {
    return {
      id: 'card-3',
      title: '烟火成拍',
      chapter: 3,
      clips: CORRECT.map(function (k, i) {
        return { key: k, label: BY_KEY[k].name, order: i + 1 };
      }),
      sample: { key: 'clap-dough', note: '拍案声短采样，供终章音乐混音' },
      collectedAt: new Date().toISOString()
    };
  }

  function success() {
    busy = true;
    clearTimeout(say._t);
    toastEl.classList.remove('is-on');
    Progress.complete(3, buildCardRecord());
    SOUNDS.forEach(function (s) {
      cards[s.key].disabled = true;
      setSlot(s.key, 'collected');
      rackLight(s.key);
    });
    showCollected();
  }

  function showCollected() {
    busy = false;
    playingKey = null;
    setStage('collected');
    SOUNDS.forEach(function (s) { setCardArt(s.key, 'collected'); });
    Array.prototype.forEach.call(ccClips.children, function (li) {
      li.classList.add('is-lit');
    });
    collectedLayer.setAttribute('aria-hidden', 'false');
    audio.cue('bell', 0.85, 1.6);
    try { btnNext.focus(); } catch (e) { /* 忽略 */ }
  }

  function onNext() {
    /* B9 转场：拍案余音 + 一声鼓响，crossfade 后载入第四幕 */
    /* 幕间接缝：把本幕产出交给第四幕（见 docs/act-seam.md） */
    Seam.depart({
      from: 'act3', to: 'act4',
      cards: ['kitchen-pat', 'kitchen-boil', 'kitchen-bowl', 'kitchen-oil'],
      marks: [1, 2, 3],
      lastCue: { key: 'hot-oil', label: '热油泼辣' },
      venue: '灶房',
      line: '四声烟火，归位成一碗面的次序。'
    });
    document.dispatchEvent(new CustomEvent('changan:act-end', {
      bubbles: true,
      detail: { from: 3, to: 4 }
    }));
    var tl = document.getElementById('transition-layer');
    if (tl) tl.classList.add('is-on');
    try { audio.crossfade('clap-dough', 'drum-dong', 1400); } catch (e) { /* 忽略 */ }
    setTimeout(function () { Journey.go('act4'); }, 1150);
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

  /* ---------------- 排序交互 ---------------- */

  var sort = new SortController(gridEl, {
    canInteract: function () { return stageName === 'cards' && !busy; },
    onSwap: function (from, to) {
      var tmp = order[from];
      order[from] = order[to];
      order[to] = tmp;
      Journey.saveAct('act3',{stage:'cards',order:order.slice()});layout();
      if (playingKey) {
        clearTimeout(playTimer);
        stopCardVisual(playingKey);
        playingKey = null;
      }
    },
    onSelect: function (key) {
      Object.keys(cards).forEach(function (k) {
        cards[k].classList.toggle('is-selected', k === key);
      });
      if (key) say('已选中「' + BY_KEY[key].glyph + '」，再点一张声卡即可互换位置。', 2200);
    },
    onActivate: playCard
  });

  /* ---------------- 启动 ---------------- */

  function boot() {
    buildCards();
    buildMarks();
    buildRack();
    buildButtons();
    buildCardList();
    bindCues();   /* 事件委托挂在 document 上，只需一次 */
    bindTools();
    /* 长安声谱：已收卡回听 */
    if (window.Changan && window.Changan.Folio) {
      window.Changan.Folio.setReplay(3, function (idx) {
        var key = CORRECT[idx];
        if (key && !busy) playCard(key);
      });
    }
    try { audio.preloadCues(['hover', 'click', 'advance', 'reveal', 'bell']); } catch (e) { /* 忽略 */ }

    /* 预取本幕全部底板，避免首次换态白闪 */
    SG.preload([
      'sound-card-default', 'sound-card-hover', 'sound-card-collected', 'sound-card-disabled',
      'sound-slot-empty', 'sound-slot-listening', 'sound-slot-collected',
      'soundmark-03-dormant', 'soundmark-03-available', 'soundmark-03-activated', 'soundmark-03-collected',
      'primary-hover-left', 'primary-hover-center', 'primary-hover-right',
      'primary-pressed-left', 'primary-pressed-center', 'primary-pressed-right',
      'primary-focus-left', 'primary-focus-center', 'primary-focus-right'
    ]);

    sortSub.textContent = '下方四个排序槽对应制作流程的先后 · 拖动声卡换位，Shift + 左右键也可换位，空格试听';

    /* 先取参：reset 分支的 replaceState 会改写 query */
    var qStage = Progress.param('stage');
    var qProgress = Progress.param('progress');
    var qFrom = Progress.param('from');

    if (Progress.param('reset') === '1') {
      Progress.reset();
      Seam.clear();                          /* 接缝一并清空，回到「无上游」状态 */
      if (window.history && history.replaceState) {
        history.replaceState(null, '', location.pathname);
      }
    }

    /* 接缝调试：
       ?from=demo  强制视为无上游（课堂演示入口即用此参）
       ?from=act2  注入一份假第二幕 handoff，验收承接段 */
    if (qFrom === 'act2') {
      Seam.depart({
        from: 'act2', to: 'act3',
        cards: [], marks: [1, 2],
        lastCue: { key: 'drum-dong', label: '远处的鼓点' },
        venue: '夜市', line: '那一声鼓，跟着你出了城。'
      });
    } else if (qFrom === 'demo') {
      Seam.clear();
    }

    var inbound = Seam.arrive('act3');
    upstreamMarks = inbound.fresh ? [] : inbound.marks.slice();
    if (carryEl) carryEl.textContent = carryText(inbound);

    var state = Progress.read();
    order = CORRECT.slice();
    layout();

    if (state.cards['3']) {
      /* 已通关：直接呈现收录态，方便复看与联调 */
      SOUNDS.forEach(function (s) {
        cards[s.key].disabled = true;
        setCardArt(s.key, 'collected');
        setSlot(s.key, 'collected');
      });
      setStage('collected');
      Array.prototype.forEach.call(ccClips.children, function (li) { li.classList.add('is-lit'); });
      collectedLayer.setAttribute('aria-hidden', 'false');
    } else {
      SOUNDS.forEach(function (s) { setSlot(s.key, 'empty'); });
      setStage('s1');
    }

    if (qProgress === '4') {
      /* 直达第四幕（调试 / 跳幕） */
      Journey.go('act4');
      return;
    }

    /* 调试参数：?stage=cards 直达排序关，供自动化验收（跳过画外音） */
    if (Journey.read().checkpoints.act3?.stage==='cards' && !state.cards['3']) startCards();
    else if(!state.cards['3'])showNarration();
    else CORRECT.forEach(rackLight);
  }

  /* 画外音推进：点击 / 空格 / Enter（E1） */
  document.addEventListener('keydown', function (e) {
    if(runtime.isModal()||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,textarea'))return;
    if (stageName !== 'narr') return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      narrAdvance();
    }
  });

  /* 调试接口：供自动化验收 */
  window.__act3 = {
    stage: function () { return stageName; },
    order: function () { return order.slice(); },
    setOrder: function (keys) { order = keys.slice(); layout(); return order.slice(); },
    submit: function () { onSubmit(); },
    voices: function () { return audio._voices.length; },
    recordings: function(){return Object.keys(audio._decoded);},
    soundLog: function(){return (audio.history||[]).slice();},
    cueBuf: function (k) { return !!(audio._cueBuf && audio._cueBuf[k]); },
    cueCount: function () { return audio._cueCount || 0; },
    unlock: function () { return audio.unlock(); },
    cueBufs: function () { return Object.keys(audio._cueBuf || {}); },
    inbound: function () { return Seam.peek(); }
  };

  runtime.setPause(function(){audio.stopAll();if(stageName==='replay'){showCollected();}if(stageName==='judging')setStage('cards');});
  function startLoaded(){audio.load('assets/act-audio/audio.json').then(function(){if(!runtime.isDisposed())boot();}).catch(function(e){if(e.name!=='AbortError')runtime.error(startLoaded);});}
  startLoaded();
})();

return runtime.dispose;
};
