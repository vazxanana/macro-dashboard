// Reach and scrolling, shared by every page (scripts/pwa.mjs links it at build; styles in assets/soft.css "Reach and scrolling").
// 1. A row of tabs or pills that scrolls sideways says so: the row gets data-ov="l", "r" or "l r" while more is hidden on
//    that side (soft.css fades that edge), and its current item is brought into view once.
// 2. A "Back to top" button on a long page, shown after a screen and a half of scrolling, above any bar fixed to the bottom.
(function () {
  'use strict';
  if (window.MX_EASE || !document.addEventListener) return; window.MX_EASE = 1;
  var STRIPS = '.hdr-sw, .c-nav, .c-tabs, .wk-pills, .eq-tabs, .u-tabs, .pf-tabs, .desk-sw, .ict-mkts, nav.toc, header.top nav.tabs, #quick, main .tabs, [data-strip]';
  var seen = typeof WeakSet === 'function' ? new WeakSet() : null, raf = 0;
  function mark(el) {
    var max = el.scrollWidth - el.clientWidth, x = Math.abs(el.scrollLeft), v = '';
    if (max > 6) { if (x > 4) v = 'l'; if (x < max - 4) v += (v ? ' ' : '') + 'r'; }
    if (el.getAttribute('data-ov') !== v) { if (v) el.setAttribute('data-ov', v); else el.removeAttribute('data-ov'); }
  }
  function center(el) {
    var on = el.querySelector('[aria-current="page"], [aria-selected="true"], .on, .cur, .active');
    if (!on || el.scrollWidth <= el.clientWidth + 6) return;
    var a = on.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (a.left < b.left + 24 || a.right > b.right - 24) el.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
  }
  function scan() {
    raf = 0;
    var list = document.querySelectorAll(STRIPS);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!el.clientWidth) continue;
      if (seen && !seen.has(el)) { seen.add(el); el.addEventListener('scroll', function () { mark(this); }, { passive: true }); center(el); }
      mark(el);
    }
  }
  function later() { if (!raf) raf = (window.requestAnimationFrame || setTimeout)(scan, 60); }
  addEventListener('resize', later, { passive: true });
  addEventListener('hashchange', function () { setTimeout(function () { var l = document.querySelectorAll(STRIPS); for (var i = 0; i < l.length; i++) if (l[i].clientWidth) center(l[i]); later(); }, 120); });
  document.addEventListener('click', function () { setTimeout(later, 150); }, true);
  setInterval(function () { if (document.visibilityState !== 'hidden') later(); }, 2500);   // rows drawn late (data arrives)

  var btn = null, shown = false;
  function make() {
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'mx-top'; btn.hidden = true;
    btn.setAttribute('aria-label', 'Back to top'); btn.title = 'Back to top';
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    btn.addEventListener('click', function () {
      var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      try { window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    });
    document.body.appendChild(btn);
  }
  // the height of a bar fixed to the bottom edge (the Desk's phone menu, ChronosTrade's order bar), so the button sits above it
  function lift() {
    var h = 0, x = window.innerWidth - 34, y = window.innerHeight - 8, els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i]; if (e === btn) continue;
      for (; e && e !== document.body; e = e.parentElement) {
        var c = getComputedStyle(e);
        if (c.position === 'fixed') { var r = e.getBoundingClientRect(); if (r.height < 140 && r.bottom >= window.innerHeight - 2) h = Math.max(h, window.innerHeight - r.top); break; }
      }
    }
    return h;
  }
  function onScroll() {
    var want = window.scrollY > window.innerHeight * 1.5 && !document.fullscreenElement && !document.querySelector('dialog[open]');
    if (want === shown) return;
    if (!btn) { if (!want || !document.body) return; make(); }
    shown = want;
    if (want) { btn.style.setProperty('--mx-top-lift', lift() + 'px'); btn.hidden = false; } else btn.hidden = true;
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', function () { if (shown && btn) btn.style.setProperty('--mx-top-lift', lift() + 'px'); }, { passive: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
  addEventListener('load', later);
})();
