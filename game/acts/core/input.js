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

    var x = e.clientX - this.ghost.dx;
    var y = e.clientY - this.ghost.dy;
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
