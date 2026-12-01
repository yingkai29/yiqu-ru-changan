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
