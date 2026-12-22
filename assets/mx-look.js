/* The second theme, "Deep water" (22 Dec 2026, owner: "Make a second theme for Aureum but I can turn on if I want on my profile").
   Loaded in every page's head by scripts/pwa.mjs, after the page's own theme script and before the first paint. The choice is
   mxLook in localStorage; nothing saved = the standard look, and this file then changes nothing. Deep water is a dark theme: while
   it is on the page is held in the dark set, and picking Light (any page's own switch) turns it off. */
(function () {
  var R = document.documentElement, KEY = 'mxLook', touched = 0;
  function saved() { try { return localStorage.getItem(KEY) === 'deep' ? 'deep' : 'standard'; } catch (e) { return 'standard'; } }
  function keep(v) { try { if (v === 'deep') localStorage.setItem(KEY, 'deep'); else localStorage.removeItem(KEY); } catch (e) {} }
  // the pages read their colours once, so a switch loads the page again
  window.mxLook = { get: saved, set: function (v) { if (v === saved()) return; keep(v); location.reload(); } };
  if (saved() !== 'deep') return;
  R.dataset.look = 'deep';
  function hold() {
    if (R.dataset.look !== 'deep') return;
    if (R.dataset.theme !== 'dark') R.dataset.theme = 'dark';
    R.style.colorScheme = 'dark';
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc && tc.getAttribute('content') !== '#1b2942') tc.setAttribute('content', '#1b2942');
  }
  function touch() { touched = Date.now(); }
  addEventListener('click', touch, true); addEventListener('keydown', touch, true);
  if (typeof MutationObserver === 'function') new MutationObserver(function () {
    if (R.dataset.look !== 'deep' || R.dataset.theme === 'dark') return;
    if (R.dataset.theme === 'light' && Date.now() - touched < 700) { keep('standard'); delete R.dataset.look; return; }   // the reader chose Light
    hold();
  }).observe(R, { attributes: true, attributeFilter: ['data-theme'] });
  hold();
  addEventListener('DOMContentLoaded', hold);
})();
