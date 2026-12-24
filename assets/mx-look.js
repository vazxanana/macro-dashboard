/* The optional themes: "Deep water" and "Liquid" (below). "Deep water" (22 Dec 2026, owner: "Make a second theme for Aureum but I can turn on if I want on my profile").
   Loaded in every page's head by scripts/pwa.mjs, after the page's own theme script and before the first paint. The choice is
   mxLook in localStorage; nothing saved = the standard look, and this file then changes nothing. Deep water is a dark theme: while
   it is on the page is held in the dark set, and picking Light (any page's own switch) turns it off. */
(function () {
  var R = document.documentElement, KEY = 'mxLook', touched = 0;
  function saved() { try { var v = localStorage.getItem(KEY); return v === 'deep' || v === 'liquid' ? v : 'standard'; } catch (e) { return 'standard'; } }
  function keep(v) { try { if (v === 'deep' || v === 'liquid') localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {} }
  // Liquid opens on its light side, the one it was made from; the reader's own switch turns it dark afterwards
  function light() { try { var p = JSON.parse(localStorage.getItem('msPrefs') || '{}') || {}; p.theme = 'light'; localStorage.setItem('msPrefs', JSON.stringify(p)); } catch (e) {} }
  // the pages read their colours once, so a switch loads the page again
  window.mxLook = { get: saved, set: function (v) { if (v === saved()) return; keep(v); if (v === 'liquid') light(); location.reload(); } };
  var own = R.dataset.glass !== undefined;   // a page made in this look (the Toolbox: <html data-glass>) wears it unless Liquid is on
  if (saved() === 'standard' && !own) return;
  // each theme's typeface (OFL, self-hosted), fetched only when the theme is on
  function face(name, weight, ext, latin) {
    if (!window.FontFace || !document.fonts) return;
    document.fonts.add(new FontFace(name, ext, { weight: weight, display: 'swap', unicodeRange: 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF' }));
    document.fonts.add(new FontFace(name, latin, { weight: weight, display: 'swap', unicodeRange: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' }));
  }
  // "Liquid" (23 Dec 2026, owner's video: "call this theme liquid"): black, white and grey. It has a light and a dark side and follows the
  // page's own Light / Dark switch, so nothing is held here. The pages made in
  // Deep water (the Toolbox, the Studio, Astraea) wear Liquid too while it is on (24 Dec 2026, owner: "keep improving the liquid theme on all pages").
  if (saved() === 'liquid') {
    R.dataset.look = 'liquid';
    face('DM Sans', '100 1000', 'url(/assets/fonts/dm-sans-latin-ext-a5d38fe9.woff2)', 'url(/assets/fonts/dm-sans-latin-9fea608a.woff2)');
    var bar = function () {
      var tc = document.querySelector('meta[name="theme-color"]'), c = R.dataset.theme === 'dark' || R.dataset.theme === 'midnight' ? '#000000' : '#ebedee';
      if (tc && tc.getAttribute('content') !== c) tc.setAttribute('content', c);
    };
    bar(); addEventListener('DOMContentLoaded', bar);
    if (typeof MutationObserver === 'function') new MutationObserver(bar).observe(R, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.createElement && document.head) { var fx = document.createElement('script'); fx.src = '/assets/mx-liquid-fx.js'; fx.async = true; document.head.appendChild(fx); }   // the ink and the smoke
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
})();
