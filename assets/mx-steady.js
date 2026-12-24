// Pages that hold their places while they load (24 Dec 2026, owner: improvement 3 of 10). What a page shows depends on the account, so no
// fixed size fits: this keeps, on the device only, how tall each block of a view was the last time it had settled, and gives it that room on
// the next visit. A block that is not there yet gets an empty place, taken away in the same frame the block arrives. Everything is let go
// after HOLD ms, or at the first view change. Only names and heights are stored, never what a block says.
(function (root) {
  'use strict';
  var KEY = 'mxSteady', HOLD = 6500, FIRST = 2500, MAX = 40, VIEWS = 28;
  // the views of a page, one stored list each and one for each width class
  function name(path, view, w) { return path.replace(/\.html$/, '').replace(/^\/(index|market-structure)?$/, '/') + '#' + (view || '') + '|' + (w < 700 ? 's' : w < 1100 ? 'm' : w < 1500 ? 'l' : 'x'); }
  function put(all, key, blocks, now) {   // the oldest views leave first
    all[key] = { t: now, b: blocks.slice(0, MAX) };
    var k = Object.keys(all).sort(function (a, b) { return all[b].t - all[a].t; });
    k.slice(VIEWS).forEach(function (x) { delete all[x]; });
    return all;
  }
  function good(e) { return Array.isArray(e) && typeof e[0] === 'string' && e[0].length < 160 && e[1] > 0 && e[1] < 4000 && (e[2] === null || typeof e[2] === 'string'); }
  var api = { name: name, put: put, good: good };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  if (!root.ResizeObserver || !root.document) return;

  var doc = document, html = doc.documentElement, held = [], ro = null, mo = null, saver = 0, early = 0, cur = '';
  function read() { try { var a = JSON.parse(localStorage.getItem(KEY) || '{}'); return a && typeof a === 'object' && !Array.isArray(a) ? a : {}; } catch (e) { return {}; } }
  function scope() { var v = html.dataset.view; return (v && doc.getElementById('v-' + v)) || doc.querySelector('main:not([hidden])'); }
  function key() { return name(location.pathname, html.dataset.view ? html.dataset.view + (/^#council\//.test(location.hash) ? location.hash.slice(8) : '') : '', innerWidth); }
  function through(e) { return !!e && e.offsetHeight === 0 && getComputedStyle(e).display === 'contents'; }   // a wrapper that draws no box of its own
  function shown(e) { return !!e && (e.offsetHeight > 0 || through(e)); }
  // a block's address: its id, or the way to it from the nearest element with one
  function addr(e, top) {
    if (e.id) return '#' + CSS.escape(e.id);
    var p = e.parentElement; if (!p || (e === top)) return '';
    var c = e.classList[0], sel = e.tagName.toLowerCase() + (c ? '.' + CSS.escape(c) : ''), same = [].filter.call(p.children, function (x) { return x.matches(sel); });
    var up = p === top ? (top.id ? '#' + CSS.escape(top.id) : 'main') : addr(p, top);
    return up ? up + '>' + sel + '@' + same.indexOf(e) : '';
  }
  function find(a) {
    var parts = a.split('>'), e = null;
    try { e = doc.querySelector(parts[0]); } catch (x) { return null; }
    for (var i = 1; e && i < parts.length; i++) { var q = parts[i].split('@'); e = [].filter.call(e.children, function (x) { return x.matches(q[0]); })[+q[1]] || null; }
    return e;
  }
  function leaves(top) {
    var out = [];
    (function walk(e, d) {
      [].forEach.call(e.children, function (k) {
        if (k.className === 'mx-hold' || /-context$/.test(k.id) || !shown(k) || /^(SCRIPT|STYLE|TEMPLATE)$/.test(k.tagName)) return;
        if (through(k)) return d < 5 && walk(k, d);
        var p = getComputedStyle(k).position; if (p === 'fixed' || p === 'absolute') return;
        if (d < 3 && k.children.length > 1 && !/\b(card|story)\b/.test(k.className) && k.offsetHeight > 200) { out.push([k, 1]); return walk(k, d + 1); }   // 1: a wrapper, only its absence is filled
        out.push([k, 0]);
      });
    })(top, 0);
    return out;
  }
  function save() {
    var top = scope(); if (!shown(top) || cur !== key() || scrollY > 4000) return;
    var b = [], limit = innerHeight * 2;
    leaves(top).forEach(function (l) {
      var e = l[0];
      if (e.getBoundingClientRect().top + scrollY > limit) return;
      var n = e.nextElementSibling, a = addr(e, top); while (n && (n.className === 'mx-hold' || !(n.offsetHeight > 0))) n = n.nextElementSibling;
      if (a) b.push([a, Math.round(e.offsetHeight), n ? addr(n, top) || null : null, e.parentElement === top && !top.id ? 'main' : addr(e.parentElement, top) || (top.id ? '#' + CSS.escape(top.id) : 'main'), +getComputedStyle(e).order || 0, l[1]]);
    });
    if (!b.length) return;
    try { localStorage.setItem(KEY, JSON.stringify(put(read(), cur, b, Date.now()))); } catch (e) { /* full or blocked: next visit moves as before */ }
  }
  function drop(h) { if (h.gap) { h.gap.remove(); h.gap = null; } }
  function let_go() {
    if (ro) ro.disconnect(); if (mo) mo.disconnect(); ro = mo = null;
    held.forEach(function (h) { drop(h); if (h.el) h.el.style.removeProperty('--mx-hold'), h.el.classList.remove('mx-held'); }); held = [];
  }
  function place(h) {
    var e = find(h.a);
    if (e && e.offsetHeight > 0) {
      drop(h);
      if (!h.w && h.el !== e) { h.el = e; e.style.setProperty('--mx-hold', h.h + 'px'); e.classList.add('mx-held'); }
      return;
    }
    if (e && ro) ro.observe(e);
    if (h.gap && h.gap.isConnected) return;
    var p = find(h.p); if (!p || !shown(p)) return;
    var n = e && e.parentElement === p ? e : h.n ? find(h.n) : null; if (n && n.parentElement !== p) n = null; if (!n && h.n) return;
    h.gap = doc.createElement('div'); h.gap.className = 'mx-hold'; h.gap.setAttribute('aria-hidden', 'true'); h.gap.style.height = h.h + 'px'; h.gap.style.order = h.o;
    p.insertBefore(h.gap, n);
  }
  function all() { held.forEach(place); }
  function hold() {
    let_go(); clearTimeout(saver); clearTimeout(early); cur = key();
    var top = scope(), e = read()[cur]; saver = setTimeout(function () { let_go(); requestAnimationFrame(save); }, HOLD);
    if (!top) return;
    ro = new ResizeObserver(all); ro.observe(top);
    if (!e || !Array.isArray(e.b)) { early = setTimeout(save, FIRST); return; }   // a first visit may be a short one
    held = e.b.filter(good).map(function (x) { return { a: x[0], h: x[1], n: x[2], p: String(x[3] || ''), o: Number.isInteger(x[4]) ? x[4] : 0, w: x[5] === 1, el: null, gap: null }; });
    mo = new MutationObserver(all); mo.observe(top, { childList: true });
    held.forEach(function (h) { var p = find(h.p); if (p && p !== top) mo.observe(p, { childList: true }); });
    all();
  }
  var css = doc.createElement('style'); css.textContent = '.mx-held{min-height:var(--mx-hold)}.mx-hold{grid-column:1/-1;flex:none;pointer-events:none}'; doc.head.appendChild(css);
  function start() {
    hold();
    if (html.dataset.view !== undefined || doc.querySelector('section.view')) {
      new MutationObserver(function () { if (key() !== cur) hold(); }).observe(html, { attributes: true, attributeFilter: ['data-view'] });
      addEventListener('hashchange', function () { if (key() !== cur) hold(); });
    }
  }
  // the page is painted while it is still being read: the places are held from the moment the view's first tag is there
  if (doc.readyState === 'loading') {
    var boot = new MutationObserver(function () { var t = scope(); if (!t) return; if (cur !== key() || !ro) hold(); else held.forEach(place); });
    boot.observe(html, { childList: true, subtree: true });
    doc.addEventListener('DOMContentLoaded', function () { boot.disconnect(); start(); });
  } else start();
  root.mxSteady = api;
})(typeof window === 'undefined' ? globalThis : window);
