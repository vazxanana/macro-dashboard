// Desk theme selection is local to each account on this device.
// The main desk has an account at boot. Side pages share the navigation's session check.
(function () {
  if ('MS_ACCT' in window) apply(window.MS_ACCT);
  else {
    window.mxLookReady = new Promise(function (resolve) {
      function ready() { resolve(window.MX_ME || null); }
      if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ready, { once: true });
      else ready();
    }).then(apply);
  }

function apply(account) {
  if (!account || !account.u || !['owner','viewer','reviewer'].includes(account.role)) return;
  var R = document.documentElement, KEY = 'mxLook:' + account.u, touched = 0;
  // Carry over the former device-wide choice once. Standard must now be explicit.
  try {
    var legacy = localStorage.getItem('mxLook');
    if (['standard','deep','liquid'].includes(legacy)) {
      if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, legacy);
      localStorage.removeItem('mxLook');
    }
  } catch (e) {}
  function saved() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === 'deep' || v === 'liquid') return v;
    } catch (e) {}
    return 'standard';
  }
  function keep(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  // The old device-wide preference belongs to the first member who uses this device.
  // Keep msPrefs in sync for chart code that reads it at startup.
  var modeKey = 'mxMode:' + account.u;
  function validMode(v) { return ['dark','light','midnight','pro'].includes(v); }
  function loadMode() {
    var mode = 'dark';
    try {
      var prefs = JSON.parse(localStorage.getItem('msPrefs') || '{}') || {};
      var choice = localStorage.getItem(modeKey);
      if (validMode(choice)) mode = choice;
      else if (!localStorage.getItem('mxModeMigrated') && validMode(prefs.theme)) mode = prefs.theme;
      localStorage.setItem('mxModeMigrated', '1');
      localStorage.setItem(modeKey, mode);
      if (validMode(prefs.theme) && prefs.theme !== mode) {
        prefs.theme = mode;
        localStorage.setItem('msPrefs', JSON.stringify(prefs));
      }
    } catch (e) {}
    R.dataset.theme = mode;
    delete R.dataset.themeAuto;
    if (R.style) R.style.colorScheme = mode === 'light' ? 'light' : 'dark';
  }
  loadMode();
  if (typeof MutationObserver === 'function') new MutationObserver(function () {
    var mode = R.dataset.theme;
    if (!validMode(mode)) return;
    R.style.colorScheme = mode === 'light' ? 'light' : 'dark';
    // Deep water imposes dark while active. Keep the member's underlying choice.
    if (R.dataset.look === 'deep' && mode !== 'light') return;
    try { localStorage.setItem(modeKey, mode); } catch (e) {}
  }).observe(R, { attributes: true, attributeFilter: ['data-theme'] });
  // Standard uses solid surfaces. Set its colour and look together before the next paint.
  function chooseSolid(mode) {
    if (mode !== 'light' && mode !== 'dark') return;
    keep('standard');
    try {
      localStorage.setItem(modeKey, mode);
      var prefs = JSON.parse(localStorage.getItem('msPrefs') || '{}') || {};
      prefs.theme = mode;
      localStorage.setItem('msPrefs', JSON.stringify(prefs));
    } catch (e) {}
    location.reload();
  }
  // the pages read their colours once, so a switch loads the page again
  window.mxLook = { solid: chooseSolid, get: saved, set: function (v) { if (!['standard','liquid','deep'].includes(v) || v === saved()) return; keep(v); location.reload(); } };
  var own = R.dataset.glass !== undefined;   // a page made in this look (the Toolbox: <html data-glass>) wears it unless Liquid is on
  if (saved() === 'standard') return;
  // each theme's typeface (OFL, self-hosted), fetched only when the theme is on
  function face(name, weight, ext, latin) {
    if (!window.FontFace || !document.fonts) return;
    document.fonts.add(new FontFace(name, ext, { weight: weight, display: 'swap', unicodeRange: 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF' }));
    document.fonts.add(new FontFace(name, latin, { weight: weight, display: 'swap', unicodeRange: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' }));
  }
  /* Liquid made one's own (25 Dec 2026, owner: "change the background of the whole website ... make liquid ink more transparent ... and able to change
     its colors"): mxLiquid = { ink: '#rrggbb', glass: 0-100, bg: 'own' | a name of mx-liquid-mine.js, lo, hi }. Set here, before the first paint; the
     picture itself comes from mx-liquid-mine.js. Text stays readable whatever is chosen: the accent is moved towards black or white until it is
     4.5 : 1, and a veil brings a picture's darkest (light side) or brightest (dark side) parts to where the page's ink can be read on them. */
  function own2() { try { var o = JSON.parse(localStorage.getItem('mxLiquid') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function lum(c) { var a = c.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }
  function cr(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }
  function css(c, a) { return a == null ? 'rgb(' + c.join(', ') + ')' : 'rgba(' + c.join(', ') + ', ' + a + ')'; }
  function liquid(o, dark) {
    var v = {}, g = typeof o.glass === 'number' && o.glass >= 0 && o.glass <= 100 ? o.glass / 100 : .75, end = dark ? [255, 255, 255] : [5, 5, 5], pic = typeof o.bg === 'string' && !!o.bg;
    v['--lq-a'] = (.70 - .62 * g).toFixed(3);
    if (pic) { var lo = +o.lo || 0, hi = o.hi == null ? 255 : +o.hi || 0; v['--lq-veil'] = Math.min(.8, Math.max(0, dark ? 1 - 104 / Math.max(1, hi) : (130 - lo) / Math.max(1, 255 - lo))).toFixed(3); }
    if (/^#[0-9a-f]{6}$/i.test(o.ink || '')) {
      var c = rgb(o.ink), t = c, u = pic ? (dark ? (+o.hi || 0) * (1 - v['--lq-veil']) : (+o.lo || 0) * (1 - v['--lq-veil']) + 255 * v['--lq-veil']) : 0, on = pic ? [u, u, u] : dark ? [28, 29, 31] : [228, 230, 231], k = 0, w = [255, 255, 255], b = [5, 5, 5], fi = cr(c, w) >= 4.5 || cr(c, w) >= cr(c, b) ? w : b;
      while (cr(t, on) < 4.6 && k < 1) { k += .05; t = mix(c, end, k); }
      ['--au-accent', '--accent', '--accent-ink', '--hz-accent', '--gold-ink', dark ? '--hzD-accent' : '--hzL-accent'].forEach(function (n) { v[n] = css(t); });
      v['--lq-fill'] = v['--au-primary'] = css(c); v['--lq-fill-ink'] = v['--au-on-primary'] = css(fi); v['--accent-bg'] = css(c, dark ? .24 : .13);
      v['--lq-smoke'] = css(dark ? mix(c, w, .35) : c); v['--lq-tint'] = css(mix(c, dark ? [17, 18, 19] : w, dark ? .82 : .9));
      v['--au-mark'] = 'linear-gradient(135deg, ' + css(mix(c, w, .3)) + ', ' + css(c) + ')'; v['--au-bg'] = css(mix(c, dark ? [0, 0, 0] : [240, 242, 243], dark ? .9 : .88));
      v['--soft-wash'] = 'linear-gradient(180deg, ' + css(mix(c, dark ? [6, 6, 7] : [246, 247, 248], dark ? .80 : .90)) + ', ' + css(mix(c, dark ? [0, 0, 0] : [232, 234, 235], dark ? .92 : .82)) + ')';
    }
    return v;
  }
  var set = [];
  function mine() {
    var o = own2(), dark = R.dataset.theme === 'dark' || R.dataset.theme === 'midnight', v = liquid(o, dark); if (!R.style || !R.style.setProperty) return;
    set.forEach(function (n) { if (!(n in v)) R.style.removeProperty(n); }); set = Object.keys(v); set.forEach(function (n) { R.style.setProperty(n, v[n], 'important'); });
    if (typeof o.bg === 'string' && o.bg) R.dataset.lqBg = o.bg; else delete R.dataset.lqBg; if (v['--lq-smoke']) R.dataset.lqInkOwn = ''; else delete R.dataset.lqInkOwn;
  }
  window.mxLiquid = { get: own2, vars: liquid, set: function (p) { var o = own2(); for (var k in p) if (p[k] == null) delete o[k]; else o[k] = p[k]; try { localStorage.setItem('mxLiquid', JSON.stringify(o)); } catch (e) { return false; } mine(); return true; } };
  // "Liquid" (23 Dec 2026, owner's video: "call this theme liquid"): black, white and grey. It has a light and a dark side and follows the
  // page's own Light / Dark switch, so nothing is held here. The pages made in
  // Deep water (the Toolbox, the Studio, Astraea) wear Liquid too while it is on (24 Dec 2026, owner: "keep improving the liquid theme on all pages").
  if (saved() === 'liquid') {
    R.dataset.look = 'liquid';
    face('DM Sans', '100 1000', 'url(/assets/fonts/dm-sans-latin-ext-a5d38fe9.woff2)', 'url(/assets/fonts/dm-sans-latin-9fea608a.woff2)');
    var bar = function () {
      mine();
      var tc = document.querySelector('meta[name="theme-color"]'), c = R.dataset.theme === 'dark' || R.dataset.theme === 'midnight' ? '#000000' : '#ebedee';
      if (tc && tc.getAttribute('content') !== c) tc.setAttribute('content', c);
    };
    bar(); addEventListener('DOMContentLoaded', bar);
    if (typeof MutationObserver === 'function') new MutationObserver(bar).observe(R, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.createElement && document.head) ['/assets/mx-liquid-fx.js', '/assets/mx-liquid-mine.js'].forEach(function (u) { var fx = document.createElement('script'); fx.src = u; fx.async = true; document.head.appendChild(fx); });   // the ink and the smoke
    return;
  }
  R.dataset.look = 'deep';
  face('Urbanist', '200 700', 'url(/assets/fonts/urbanist-latin-ext-f71047c0.woff2)', 'url(/assets/fonts/urbanist-latin-7981ef90.woff2)');
  function hold() {
    if (R.dataset.look !== 'deep') return;
    if (R.dataset.theme !== 'dark') R.dataset.theme = 'dark';
    R.style.colorScheme = 'dark';
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc && tc.getAttribute('content') !== '#26344a') tc.setAttribute('content', '#26344a');
  }
  function touch() { touched = Date.now(); }
  addEventListener('click', touch, true); addEventListener('keydown', touch, true);
  if (typeof MutationObserver === 'function') new MutationObserver(function () {
    if (R.dataset.look !== 'deep' || R.dataset.theme === 'dark') return;
    if (!own && R.dataset.theme === 'light' && Date.now() - touched < 700) { keep('standard'); delete R.dataset.look; return; }   // the reader chose Light
    hold();
  }).observe(R, { attributes: true, attributeFilter: ['data-theme'] });
  hold();
  addEventListener('DOMContentLoaded', hold);
}
})();
