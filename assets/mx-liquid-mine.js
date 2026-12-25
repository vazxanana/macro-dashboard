// Liquid's own background picture, and its controls on the Profile (25 Dec 2026). Loaded by mx-look.js only while Liquid is on. The picture
// stays on this device (IndexedDB, never sent anywhere); mx-look.js holds the colour, the glass and the veil that keeps the text readable.
(function () {
  'use strict';
  var R = document.documentElement, L = window.mxLiquid; if (!L) return;
  // ready-made backgrounds: css, then the brightness of their darkest and brightest parts and the side they are made for
  var BG = {
    dawn: ['Dawn', 'radial-gradient(90% 80% at 12% 8%, #ffd9b8, transparent 62%), radial-gradient(80% 90% at 92% 18%, #f7b7c9, transparent 60%), radial-gradient(100% 90% at 60% 110%, #a9c4f5, transparent 65%), #efe3ea', 176, 240, 'light'],
    mist: ['Mist', 'radial-gradient(80% 70% at 20% 90%, #9fc7c4, transparent 62%), radial-gradient(90% 80% at 85% 10%, #cfe3ef, transparent 60%), radial-gradient(60% 60% at 50% 45%, #f4f7f4, transparent 70%), #c6d6d8', 176, 246, 'light'],
    ocean: ['Ocean', 'radial-gradient(90% 80% at 80% 0%, #2f86b8, transparent 60%), radial-gradient(80% 90% at 5% 60%, #0f5f7d, transparent 62%), radial-gradient(80% 70% at 70% 110%, #123a78, transparent 65%), #07192e', 22, 130, 'dark'],
    aurora: ['Aurora', 'radial-gradient(70% 60% at 18% 12%, #1fa58a, transparent 62%), radial-gradient(80% 70% at 85% 30%, #5b45c9, transparent 60%), radial-gradient(90% 60% at 45% 110%, #13507c, transparent 65%), #070d1c', 14, 135, 'dark'],
    dusk: ['Dusk', 'radial-gradient(90% 70% at 85% 95%, #d9733f, transparent 60%), radial-gradient(80% 80% at 10% 80%, #8d2f62, transparent 62%), radial-gradient(90% 80% at 45% 0%, #35276b, transparent 66%), #150f26', 18, 142, 'dark']
  };
  var INKS = [['', 'Black and white', 'linear-gradient(135deg, #f5f5f5 50%, #050505 50%)'], ['#2f6bff', 'Blue'], ['#7a4dff', 'Violet'], ['#0b8f8a', 'Teal'], ['#2c8a4b', 'Green'], ['#c08a1e', 'Gold'], ['#e0683a', 'Orange'], ['#d6446f', 'Rose']];
  var el = null, url = '';
  function db(mode, f) {
    return new Promise(function (ok, no) {
      var q = indexedDB.open('mx-liquid', 1); q.onupgradeneeded = function () { q.result.createObjectStore('bg'); }; q.onerror = function () { no(q.error); };
      q.onsuccess = function () { var d = q.result, t = d.transaction('bg', mode), r = f(t.objectStore('bg')); t.oncomplete = function () { d.close(); ok(r.result); }; t.onabort = t.onerror = function () { d.close(); no(t.error); }; };
    });
  }
  function read() { return db('readonly', function (s) { return s.get('pic'); }).then(function (b) { return b ? new Blob([b], { type: 'image/jpeg' }) : null; }); }
  function show(bg) {
    if (!bg) { if (el) el.style.backgroundImage = ''; if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'lq-bg'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
    el.hidden = false; el.style.background = bg;
  }
  async function paint() {
    var o = L.get();
    if (o.bg === 'own') {
      try { if (!url) { var b = await read(); if (b) url = URL.createObjectURL(b); } } catch (e) {}
      if (L.get().bg !== 'own') return; if (url) { show('url("' + url + '") center / cover no-repeat'); return; }
      L.set({ bg: null, lo: null, hi: null }); show(null); return;   // the browser cleared it
    }
    if (o.bg && Object.prototype.hasOwnProperty.call(BG, o.bg)) show(BG[o.bg][1]); else show(null);
  }
  // how dark and how bright the picture gets, over patches rather than single points
  function range(c) {
    var s = document.createElement('canvas'), g = s.getContext('2d', { willReadFrequently: true }), a = [], d; s.width = 40; s.height = 25; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 40, 25); d = g.getImageData(0, 0, 40, 25).data;
    for (var i = 0; i < d.length; i += 4) a.push(.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]); a.sort(function (x, y) { return x - y; });
    return { lo: Math.round(a[Math.floor(a.length * .04)]), hi: Math.round(a[Math.floor(a.length * .96)]), mid: a[a.length >> 1] };
  }
  function side(s) { var now = R.dataset.theme === 'dark' || R.dataset.theme === 'midnight' ? 'dark' : 'light'; if (s !== now && window.msSetTheme) window.msSetTheme(s); }   // a dark picture is easiest to read on the dark side
  function pick(f, say) {
    var u = URL.createObjectURL(f), im = new Image();
    im.onerror = function () { URL.revokeObjectURL(u); say('This browser cannot read that file as a picture. Choose a JPEG or PNG.'); };
    im.onload = function () {
      var k = Math.min(1, 2560 / Math.max(im.width, im.height)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      g.fillStyle = '#808080'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); var r = range(c);
      c.toBlob(async function (b) {
        try { var raw = await b.arrayBuffer(); await db('readwrite', function (s) { return s.put(raw, 'pic'); }); } catch (e) { say('This browser could not keep the picture: its storage is full or blocked.'); return; }
        if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); L.set({ bg: 'own', lo: r.lo, hi: r.hi }); side(r.mid < 128 ? 'dark' : 'light'); await paint(); draw(); say('Your picture is behind every page.');
      }, 'image/jpeg', .84);
    };
    im.src = u;
  }

  // ── the Profile's controls ──
  var root = null, note = '';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function say(t) { note = t; var n = root && root.querySelector('#lq-say'); if (n) n.textContent = t; }
  function draw() {
    if (!root) return; var o = L.get(), ink = String(o.ink || '').toLowerCase(), own = !!ink && !INKS.some(function (x) { return x[0] === ink; }), f = document.activeElement && root.contains(document.activeElement) ? document.activeElement.id : '';
    root.innerHTML = '<fieldset role="radiogroup" aria-labelledby="lq-l1"><legend id="lq-l1">Colour of the ink, glass and buttons</legend>'
      + INKS.map(function (x, i) { return '<button type="button" class="lq-dot" id="lq-i' + i + '" role="radio" data-ink="' + x[0] + '" aria-checked="' + (ink === x[0]) + '" aria-label="' + x[1] + '" title="' + x[1] + '" style="--sw: ' + (x[2] || 'linear-gradient(' + x[0] + ', ' + x[0] + ')') + '"></button>'; }).join('')
      + '<label class="lq-dot" title="Any colour" aria-checked="' + own + '" role="presentation" style="--sw: ' + (own ? 'linear-gradient(' + esc(ink) + ', ' + esc(ink) + ')' : 'conic-gradient(#e0683a, #c08a1e, #2c8a4b, #0b8f8a, #2f6bff, #7a4dff, #d6446f, #e0683a)') + '"><input type="color" id="lq-any" aria-label="Any colour" value="' + esc(ink || '#2f6bff') + '"></label></fieldset>'
      + '<fieldset><legend><label for="lq-glass">How clear the glass is</label></legend><input type="range" id="lq-glass" min="0" max="100" step="5" value="' + (typeof o.glass === 'number' ? o.glass : 75) + '"></fieldset>'
      + '<fieldset role="radiogroup" aria-labelledby="lq-l2"><legend id="lq-l2">Background of the whole site</legend><div class="lq-bgs">'
      + '<button type="button" class="lq-bgt" id="lq-b-none" role="radio" data-bg="" aria-checked="' + !o.bg + '"><i style="--sw: var(--soft-wash)"></i>Plain</button>'
      + Object.keys(BG).map(function (k) { return '<button type="button" class="lq-bgt" id="lq-b-' + k + '" role="radio" data-bg="' + k + '" aria-checked="' + (o.bg === k) + '"><i style="background: ' + BG[k][1] + '"></i>' + BG[k][0] + '</button>'; }).join('')
      + '<button type="button" class="lq-bgt" id="lq-b-own" role="radio" data-bg="own" aria-checked="' + (o.bg === 'own') + '"><i style="' + (url ? 'background: url(&quot;' + url + '&quot;) center / cover' : 'border: 1px dashed var(--au-line-strong)') + '"></i>' + (o.bg === 'own' ? 'Change picture' : 'My picture') + '</button></div>'
      + '<input type="file" id="lq-file" accept="image/*" aria-label="Background picture" hidden><small id="lq-say" role="status">' + esc(note) + '</small><small>Kept on this device. Behind a strong picture the page adds a light veil, so the text stays readable.</small></fieldset>';
    if (f && document.getElementById(f)) document.getElementById(f).focus();
  }
  function controls() {
    root = document.getElementById('ms-pf-liq'); if (!root) return; root.hidden = false; draw();
    root.addEventListener('click', function (e) {
      var i = e.target.closest('[data-ink]'), b = e.target.closest('[data-bg]');
      if (i) { L.set({ ink: i.dataset.ink || null }); draw(); }
      if (b) {
        var k = b.dataset.bg; if (k === 'own') { document.getElementById('lq-file').click(); return; }
        note = ''; if (k) { L.set({ bg: k, lo: BG[k][2], hi: BG[k][3] }); side(BG[k][4]); }
        else { L.set({ bg: null, lo: null, hi: null }); if (url) { URL.revokeObjectURL(url); url = ''; } db('readwrite', function (s) { return s.delete('pic'); }).catch(function () {}); }
        paint(); draw();
      }
    });
    root.addEventListener('input', function (e) { if (e.target.id === 'lq-glass') L.set({ glass: +e.target.value }); if (e.target.id === 'lq-any') L.set({ ink: e.target.value.toLowerCase() }); });
    root.addEventListener('change', function (e) { if (e.target.id === 'lq-any') draw(); if (e.target.id === 'lq-file') { var f = e.target.files[0]; e.target.value = ''; if (f) { say('Preparing your picture…'); pick(f, say); } } });
  }
  function start() { paint().then(draw); controls(); }
  addEventListener('storage', function (e) { if (e.key === 'mxLiquid') { L.set({}); url = ''; paint(); } });   // changed in another tab
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();
