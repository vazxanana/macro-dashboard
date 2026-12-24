// Simpler Home (17 Nov 2026): fills the answer-first Home of a screen wider than 640 px (#hs-home) with the phone view's own pure
// pieces (window.MS_PS: answer, openRows, rowHTML, needs), from what the page already worked out (MS_TODAY, MS_LIVE, FLOAT,
// MS_COUNCIL). Fetches nothing, computes no new figure. Our own open trades and the shadow ones are two lists, never one figure;
// forward results only (a backtest replay is never in the sentence). The disclosure "More on the desk" opens the old Home.
(function () {
  var $ = function (id) { return document.getElementById(id); }, P = window.MS_PS, V = $('v-home');
  if (!P || !V || !$('hs-home')) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cls = function (v) { return v > 0.004 ? 'pos' : v < -0.004 ? 'neg' : ''; };
  var pl = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  var set = function (id, html) { var e = $(id); if (e && e._h !== html) { e._h = html; e.innerHTML = html; } return e; };
  var txt = function (id) { var e = $(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  function today() {
    if (window.msLost && window.msLost()) { ['hs-a', 'hz-wk'].forEach(function (id) { set(id, 'The results could not be loaded.'); }); set('hs-s-w', 'The page keeps trying.'); return; }
    var a = P.answer(window.MS_TODAY); if (!a) return;
    set('hs-a', a.head); set('hs-s-w', a.sub);
  }
  // the split the phone uses: ours first, then the shadow rows apart, with their own count and floating figure
  function open() {
    var Lv = window.msHomeLive ? window.msHomeLive() : window.MS_LIVE, F = window.msHomeLive ? Lv && Lv.F : window.FLOAT; if (!Lv) return;
    var G = P.openRows(Lv.items), ours = G.filter(function (g) { return !g.sh; }), sh = G.filter(function (g) { return g.sh; });
    var n = F ? F.open : ours.reduce(function (s, g) { return s + g.n; }, 0), shn = F ? F.sh : sh.reduce(function (s, g) { return s + g.n; }, 0);
    var ul = $('hs-o-list'); if (ul) ul.removeAttribute('aria-busy');
    if (window.msLost && window.msLost()) { set('hs-o-list', '<li class="hs-none">The open trades could not be loaded. The page keeps trying.</li>'); set('hs-o-n', ''); return; }
    set('hs-o-list', ours.length ? ours.slice(0, 5).map(P.rowHTML).join('') : '<li class="hs-none">No trade of ours is open right now.</li>');
    set('hs-o-n', n ? pl(n, 'trade') + (F ? ' · floating <b class="' + cls(F.liveTot || 0) + '">' + P.rT(F.liveTot || 0) + '</b>' : '') : '');
    var box = $('hs-sh'); if (box) box.hidden = !sh.length;
    var shh = box && box.querySelector ? box.querySelector('h3') : null, stp = P.stopped && P.stopped().sh;   // 6 Dec 2026: the shadow systems stopped on 3 Dec
    if (shh) { var ht = stp ? 'Shadow, from before the 3 Dec stop' : 'Shadow, followed on paper'; if (shh.textContent !== ht) { shh.textContent = ht; shh.title = stp ? 'Setups a rule blocked, recorded until the shadow systems stopped on 3 Dec 2026; each runs to its exit' : 'Setups a rule blocked, followed on paper'; } }
    set('hs-sh-list', sh.slice(0, 3).map(function (g) { return P.rowHTML(Object.assign({}, g, { sh: false })); }).join(''));   // the heading already says shadow
    var shf = F ? (F.tot || 0) - (F.liveTot || 0) : null;
    set('hs-sh-n', shn ? pl(shn, 'trade') + (shf == null ? '' : ' · floating <b class="' + cls(shf) + '">' + P.rT(shf) + '</b>') : '');
    var all = $('hs-o-all'), more = Math.max(0, ours.length - 5) + Math.max(0, sh.length - 3);
    if (all) all.textContent = more ? 'All open trades (' + more + ' more ' + (more === 1 ? 'row' : 'rows') + ')' : 'All open trades';
  }
  // what waits: the week pane's own decisions (owner), the data feeds alone (reviewer), plus unreviewed losses: MS_PS.needs
  function need() {
    var C = window.MS_COUNCIL; if (!C || !C.at) return;
    var nb = $('ms-cn-n-review'), losses = nb ? parseInt(nb.textContent, 10) || 0 : 0, owner = window.MS_WHO === 'owner';
    var L = P.needs(C, owner, losses, Date.now() / 1000);
    if (!L.length && P.unread(C, owner)) { set('hs-need-list', '<li class="hs-none">This could not be checked: the council\'s data did not load. The page keeps trying.</li>'); set('hs-need-n', ''); return; }
    set('hs-need-list', L.length ? L.map(function (t) { t = String(t); return '<li>' + esc(t.charAt(0).toUpperCase() + t.slice(1)) + '</li>'; }).join('') : '<li class="hs-none">' + (owner ? 'Nothing waits on you: no Coach proposal, decaying system or data problem.' : 'Nothing waits on you: no data problem.') + '</li>');
    set('hs-need-n', L.length ? (L.length === 1 ? '1 thing' : L.length + ' things') : '');
    var go = $('hs-need-go'), h = owner ? '#council/week' : '#council/overview';
    if (go) { go.setAttribute('href', h); go.textContent = h === '#council/week' ? 'Open this week' : 'Open the council'; }
  }
  // the date line, the news warning and the market headline come from the old Home (now inside the disclosure)
  function mirror() {
    var d = [txt('h-date'), txt('h-clock')].filter(Boolean).join(' · '); if (d) set('hs-date', esc(d));
    var w = $('h-warn'), hw = $('hs-warn'); if (w && hw) { if (hw.hidden !== w.hidden) hw.hidden = w.hidden; set('hs-warn', w.innerHTML); }
    var h = txt('h-head'); set('hs-more-s', esc((h && !/^Loading/.test(h) ? h + ' · ' : '') + 'results by day, week and month, the markets, sessions and the sections'));
  }
  var btn = $('hs-more-t');
  if (btn) btn.addEventListener('click', function () {
    var on = !V.classList.contains('hs-open'); V.classList.toggle('hs-open', on); btn.setAttribute('aria-expanded', String(on));
    if (on) setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, 0);   // a chart drawn while folded has no width
  });
  document.addEventListener('ms:today', today);
  document.addEventListener('ms:live', open);
  document.addEventListener('ms:council', need);
  document.addEventListener('ms:council', open);   // the shadow heading reads config (6 Dec 2026)
  if (typeof MutationObserver === 'function') { var mo = new MutationObserver(mirror); ['h-date', 'h-clock', 'h-warn', 'h-head'].forEach(function (id) { var e = $(id); if (e) mo.observe(e, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); });
    var nb0 = $('ms-cn-n-review'); if (nb0) new MutationObserver(need).observe(nb0, { childList: true, characterData: true, subtree: true }); }
  window.MS_HS = { today: today, open: open, need: need, mirror: mirror };
  mirror(); today(); open(); need();
  setTimeout(function () { mirror(); need(); }, 2500);
})();
