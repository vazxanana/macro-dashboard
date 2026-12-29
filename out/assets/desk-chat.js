// The Aureum Desk chat panel (9 Dec 2026, stage 3; scripts/pwa.mjs links it at build on every page). OWNER ONLY for now: it asks
// who is signed in (MX_ME or /api/me): it draws nothing unless that is the owner (asked on every page load, never remembered, so a sign-out hides it at once); the endpoint refuses everyone else anyway.
// Display only: no order, no stop, no setting is touched from here.
(function () {
  'use strict';
  if (window.MX_CHAT || !document.addEventListener) return; window.MX_CHAT = 1;
  var root, log, input, btn, info, busy = false;
  function market() {
    var m = /[?&]s=([A-Za-z0-9_-]+)/.exec(location.search); if (m) return m[1];
    try { var el = document.querySelector('[data-market].on, [data-sym].on, #ms-mkt'); if (el) return (el.getAttribute('data-market') || el.getAttribute('data-sym') || el.value || '').slice(0, 24); } catch (e) {}
    return '';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(kind, text, extra) {
    var m = el('div', 'dc-m dc-' + kind); m.appendChild(el('p', '', text));
    if (extra && extra.points && extra.points.length) { var ul = el('ul'); extra.points.forEach(function (p) { ul.appendChild(el('li', '', p)); }); m.appendChild(ul); }
    if (extra && extra.sources && extra.sources.length) m.appendChild(el('small', '', 'From: ' + extra.sources.map(function (s) { return s.ref; }).join(' · ')));
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  }
  // the check for a person at risk, loaded here when the companion has not (its fingerprinted address is in the page's template)
  function careReady(then) {
    if (window.AureumSaturnTalk) return false;
    var t = document.querySelector('template[data-companion-module="saturn-talk"]'), src = t && t.content.querySelector('script');
    if (!src || document.getElementById('mx-care-js')) return false;
    var s = document.createElement('script'); s.id = 'mx-care-js'; s.src = src.getAttribute('src'); s.onload = s.onerror = then; document.head.appendChild(s); return true;
  }
  function ask() {
    var q = input.value.trim(); if (busy || q.length < 3 || careReady(ask)) return;
    // a person at risk is answered here and nothing is sent (assets/saturn-talk.js, when the companion has loaded it)
    var T = window.AureumSaturnTalk; if (T && T.distress(q)) { input.value = ''; add('q', q); add('a', T.create().support(q)); return; }
    busy = true; btn.disabled = true; input.value = ''; add('q', q); var wait = add('a', 'Reading the desk…');
    fetch('/api/desk-chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, market: market() }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        wait.remove();
        if (j.state === 'ok' && j.answer) add('a', j.answer.answer, j.answer);
        else add('n', j.message || j.error || 'No answer this time.');
      }).catch(function () { wait.remove(); add('n', 'The assistant could not be reached.'); })
      .then(function () { busy = false; btn.disabled = false; input.focus(); });
  }
  function build() {
    var css = el('style'); css.textContent =
      '#mx-chat-fab{position:fixed;right:16px;bottom:16px;z-index:900;min-height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--bd,#8884);background:var(--au-solid,var(--card,#fff));color:var(--au-ink,var(--tx,#111));font:600 14px/1 inherit;cursor:pointer;box-shadow:0 4px 18px #0003}' +
      '#mx-chat{position:fixed;right:16px;bottom:68px;z-index:901;width:min(380px,calc(100vw - 32px));height:min(540px,calc(100vh - 100px));display:none;flex-direction:column;border:1px solid var(--bd,#8884);border-radius:14px;background:var(--au-solid,var(--card,#fff));color:var(--au-ink,var(--tx,#111));box-shadow:0 8px 32px #0004;overflow:hidden}' +
      '#mx-chat.on{display:flex}#mx-chat header{padding:10px 14px;font-weight:600;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--bd,#8883)}' +
      '#mx-chat header button{border:0;background:none;color:inherit;font-size:20px;min-width:44px;min-height:44px;cursor:pointer}' +
      '#mx-chat .dc-log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px}' +
      '.dc-m{max-width:92%;padding:8px 11px;border-radius:10px;font-size:14px;line-height:1.45;background:var(--bg2,#8881)}.dc-m p{margin:0}.dc-m ul{margin:6px 0 0 16px;padding:0}.dc-m small{display:block;margin-top:6px;opacity:.75}' +
      '.dc-q{align-self:flex-end;background:var(--ac,#2a6df4);color:#fff}.dc-n{opacity:.8;font-style:italic}' +
      '#mx-chat form{display:flex;gap:8px;padding:10px;border-top:1px solid var(--bd,#8883)}#mx-chat input{flex:1;min-height:44px;padding:0 10px;border-radius:8px;border:1px solid var(--bd,#8886);background:transparent;color:inherit;font-size:16px}' +
      '#mx-chat form button{min-height:44px;padding:0 14px;border-radius:8px;border:0;background:var(--ac,#2a6df4);color:#fff;font-weight:600;cursor:pointer}' +
      '@media(max-width:640px){#mx-chat-fab{bottom:76px}#mx-chat{bottom:128px}#mx-chat-fab.dc-np{display:none}}@media(prefers-reduced-motion:no-preference){#mx-chat.on{animation:dcin .18s ease-out}}@keyframes dcin{from{opacity:0;transform:translateY(8px)}}';
    document.head.appendChild(css);
    var fab = el('button', '', 'Ask the desk'); fab.id = 'mx-chat-fab'; if (document.getElementById('tb') || document.getElementById('cp-grid')) fab.className = 'dc-np';   // ChronosTrade and X Charts have their own bottom bar on a phone: no button over it
     fab.type = 'button'; fab.setAttribute('aria-expanded', 'false'); fab.setAttribute('aria-controls', 'mx-chat');
    root = el('section'); root.id = 'mx-chat'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Ask the desk');
    var h = el('header'); h.appendChild(el('span', '', 'Ask the desk')); var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); h.appendChild(x);
    log = el('div', 'dc-log'); log.setAttribute('aria-live', 'polite');
    var f = el('form'); input = el('input'); input.type = 'text'; input.maxLength = 400; input.placeholder = 'Ask about a currency, a cycle, the news'; input.setAttribute('aria-label', 'Your question');
    btn = el('button', '', 'Ask'); btn.type = 'submit'; f.appendChild(input); f.appendChild(btn);
    info = el('div', 'dc-m dc-n', 'Facts only: what the desk holds on each currency, its cycles and the news. No trade advice.'); log.appendChild(info);
    root.appendChild(h); root.appendChild(log); root.appendChild(f); document.body.appendChild(root); document.body.appendChild(fab);
    function toggle(on) { root.classList.toggle('on', on); fab.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) input.focus(); }
    fab.addEventListener('click', function () { toggle(!root.classList.contains('on')); }); x.addEventListener('click', function () { toggle(false); fab.focus(); });
    f.addEventListener('submit', function (e) { e.preventDefault(); ask(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('on')) { toggle(false); fab.focus(); } });
  }
  function start() {
    // who is signed in: the shared answer of mx-nav.js when the page has it, else /api/me (never a request to the chat endpoint for others)
    var api = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname); if (!api) return;
    var me = window.MX_ME || fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return (j && j.account) || null; }, function () { return null; });
    me.then(function (a) { if (a && (a.u === 'owner' || a.role === 'owner') && !window.AureumGlobalCompanion) build(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
