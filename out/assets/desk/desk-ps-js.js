// Simple phone view (11 Nov 2026): fills the phone summary blocks and runs the folds. It reads what the page already worked
// out (window.MS_TODAY and window.MS_LIVE from the main script, window.FLOAT, MS_WEEK.decisions on the loaded council files)
// and fetches nothing. Display only. Pure pieces on window.MS_PS for tests/qa-sweep.test.mjs.
(function () {
  var R = document.documentElement, $ = function (id) { return document.getElementById(id); };
  R.dataset.psReady = '1';   // from here the script folds the desk cards itself (#ms-ps-css held them back until now)
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var rT = function (v) { return typeof v === 'number' && isFinite(v) ? (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + Math.abs(v).toFixed(2) + 'R' : '—'; };
  var cls = function (v) { return v > 0.004 ? 'pos' : v < -0.004 ? 'neg' : ''; };
  var pl = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  // today in one sentence: the forward paper result of the main systems (what the Today strip counts), before costs
  function answer(T) {
    if (!T || !T.D) return null;
    var D = T.D, W = T.W || { n: 0, R: 0 };
    return { head: D.n ? 'Today: <b class="' + cls(D.R) + '">' + rT(D.R) + '</b><small>on ' + pl(D.n, 'closed trade') + '</small>' : 'Nothing closed today',
      sub: W.n ? 'This week <b class="' + cls(W.R) + '">' + rT(W.R) + '</b> on ' + pl(W.n, 'closed trade') + '.' : 'Nothing closed this week yet.' };
  }
  // what is open now: one row per market and side; our own trades and the shadow ones (setups a rule blocked, followed on
  // paper) are never added into one figure: our own rows come first, then the shadow rows by the size of the floating result
  function openRows(items) {
    var G = {}, order = [];
    (items || []).forEach(function (i) { var x = i && i.x; if (!x || x.tracker) return; var k = x.market + '|' + x.side + '|' + (x.shadow ? 's' : x.obs ? 'b' : 'o'); if (!G[k]) { G[k] = { x: x, n: 0, sh: !!x.shadow, fl: null, id: x.id }; order.push(k); }
      var g = G[k]; g.n++; if (typeof i.fl === 'number') g.fl = (g.fl || 0) + i.fl; });
    return order.map(function (k) { return G[k]; }).sort(function (a, b) { return (a.sh - b.sh) || (Math.abs(b.fl || 0) - Math.abs(a.fl || 0)); });
  }
  // What Home calls open (23 Dec 2026): Obsidian's open trades (for an account that may see them) before the council's own and the shadow
  // records. null while they are still being read, so Home never says "none open" too early. The Council's panes keep MS_LIVE.
  window.msHomeLive = function () {
    var L = window.MS_LIVE, F = window.FLOAT, O = window.MS_OBS_OPEN || []; if (!L || window.MS_OBS_WAIT) return null;
    var fl = O.reduce(function (s, i) { return s + i.fl; }, 0);
    return { items: O.concat(L.items || []), F: F ? { open: (F.open || 0) + O.length, sh: F.sh, tot: (F.tot || 0) + fl, liveTot: (F.liveTot || 0) + fl, risk: F.risk } : null };
  };
  function rowHTML(g) {
    var note = [g.n > 1 ? g.n + ' trades' : '', g.sh ? 'shadow' : ''].filter(Boolean).join(' · ');
    return '<li><a href="' + (g.x.obs ? '#obsidian' : '#trade/' + encodeURIComponent(g.id)) + '"><span class="chip ' + esc(g.x.side) + '">' + esc(String(g.x.side).toUpperCase()) + '</span><span class="ps-r-t">' + esc(g.x.label) + (note ? '<small>' + esc(note) + '</small>' : '') + '</span>'
      + (g.fl == null ? '<span class="ps-r-r wait">waiting for its entry</span>' : '<span class="ps-r-r ' + cls(g.fl) + '">' + rT(g.fl) + '</span>') + '</a></li>';
  }
  // what waits on the person: the week pane's own list (Coach proposals, a decaying live system, ICT filters, data feeds, pauses)
  // for the owner, the data feeds alone for a reviewer, plus the losses of the last 24 h nobody reviewed yet
  function needs(C, owner, losses, now) {
    var L = []; try { L = (window.MS_WEEK && C ? window.MS_WEEK.decisions({ coach: C.coach, health: C.health, config: C.config }, now, []) : []) || []; } catch (e) { L = []; }
    L = L.filter(function (d) { return d.k !== 'pause' && (owner || d.k === 'data'); }).map(function (d) { return d.title; });
    if (losses > 0) L.push(losses === 1 ? '1 loss to review' : losses + ' losses to review');
    return L;
  }
  // ── second pass: the Council's other panes. Each answer is one sentence from sums the pane already worked out ──
  // Trades: the forward paper record of the tab on screen; the backtest replay is its own sentence, never one figure with it
  var TABS = { live: 'Live · our system', shadow: 'Shadow · setups a rule blocked', journal: 'Closed · our system', all: 'All trades' };
  function tradesAnswer(T) {
    if (!T || !T.fwd) return null; var f = T.fwd, r = T.rp || { n: 0 }, o = T.open || 0;
    return { k: (TABS[T.tab] || TABS.live) + ' · paper, before costs',
      head: f.n ? 'Forward record: <b class="' + cls(f.R) + '">' + rT(f.R) + '</b><small>on ' + pl(f.n, 'closed trade') + ' · ' + f.w + ' won</small>' : 'No forward trade closed yet',
      sub: (o ? pl(o, 'trade') + ' open or waiting for ' + (o === 1 ? 'its' : 'their') + ' entry. ' : '') + (r.n ? 'Backtest replay, not traded and kept apart: <b class="' + cls(r.R) + '">' + rT(r.R) + '</b> over ' + pl(r.n, 'trade') + '.' : ''),
      fold: f.n ? Math.round(f.w / f.n * 100) + '% won, ' + f.w + ' of ' + f.n : '' };
  }
  // This week: Meridian live after costs; the ICT desk is a separate edge and gets its own sentence; then what waits
  function weekAnswer(N, dec) {
    if (!N || !N.live) return null; var a = N.live, i = N.ict || { n: 0 }, sh = N.shadow || { n: 0, net: 0 };
    return { k: (N.title || 'This week') + ' · paper, after costs',
      head: a.n ? 'Meridian live: <b class="' + cls(a.net) + '">' + rT(a.net) + '</b><small>on ' + pl(a.n, 'closed trade') + ' · ' + a.w + ' won, ' + a.l + ' lost</small>' : 'No Meridian live trade closed',
      sub: 'ICT desk A-setups, a separate edge: ' + (i.n ? '<b class="' + cls(i.net) + '">' + rT(i.net) + '</b> on ' + pl(i.n, 'trade') + (i.rp ? (i.rp === i.n ? ', all from the desk replay' : ', ' + i.rp + ' from the desk replay') : '') : 'none closed') + '.'
        + (dec == null ? '' : '<span class="ps-a-f">' + (dec ? (dec === 1 ? '1 decision waits' : dec + ' decisions wait') + ' on you, listed below.' : 'Nothing waits on you.') + '</span>'),
      fold: (sh.n ? 'shadow book ' + rT(sh.net) : 'no shadow trade closed') + ' · ' + pl(N.rules || 0, 'rule change') };
  }
  // Review: the losses of the last 24 hours nobody reviewed yet (the Review tab's own count: live and shadow paper trades)
  function reviewAnswer(n) {
    return { head: n ? '<b>' + n + '</b> ' + (n === 1 ? 'loss' : 'losses') + ' to review<small>closed in the last 24 hours, live and shadow paper trades together</small>' : 'No new loss to review<small>none closed in the last 24 hours without a review</small>',
      sub: 'Open a strategy below, then a trade, and say why it failed.' };
  }
  // a folded card's row: its heading up to the first " · ", and one line of what it holds (the rest of the heading, or the
  // first sentence of the card's own summary once it is drawn)
  function rowText(head, small, live) {
    var t = String(head || '').replace(/\s+/g, ' ').trim(), s = String(small || '').replace(/\s+/g, ' ').trim(), k = t.indexOf(' · ');
    if (k > 0) { if (!s) s = t.slice(k + 3); t = t.slice(0, k); }
    var l = String(live || '').replace(/\s+/g, ' ').trim(); if (l && !/^(Loading|Waiting)\b/.test(l)) s = (/^.*?[.!?](?=\s)/.exec(l) || [l])[0];
    return { t: t.replace(/[·:\s]+$/, '').slice(0, 64), s: s.replace(/^[·\s]+/, '').slice(0, 150) };
  }
  // the files behind "nothing waits on you" (health for everyone, the Coach for the owner) were not read: nothing can be said
  function unread(C, owner) { return !C.health || (owner && !C.coach); }
  window.MS_PS = { unread: unread, answer: answer, openRows: openRows, rowHTML: rowHTML, needs: needs, rT: rT, tradesAnswer: tradesAnswer, weekAnswer: weekAnswer, reviewAnswer: reviewAnswer, rowText: rowText, stopped: stopped };

  var set = function (id, html) { var e = $(id); if (e && e._h !== html) { e._h = html; e.innerHTML = html; } return e; };
  // what stopped (6 Dec 2026), read from config: the shadow systems (shadowCut, 3 Dec) and the council's own systems (councilObsidian,
  // item 66, from 4 Dec); display only
  function stopped() { var C = window.MS_COUNCIL, c = (C && C.config) || {}, co = c.councilObsidian || {}, m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(co.from || ''));
    return { sh: !!(c.shadowCut && +c.shadowCut.all > 0) || co.on === true, cob: co.on === true ? (m ? +m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1] : 'the switch') : '' }; }
  function drawToday() {
    if (window.msLost && window.msLost()) { set('ps-a', 'The results could not be loaded.'); set('ps-a-s', 'The page keeps trying.'); return; }
    var T = window.MS_TODAY, a = answer(T); if (!a) return;
    var S = stopped();
    // 6 Dec 2026 (round 12): when Home's figures are Obsidian's forward record (#ms-obs-js), the phone says so too; it called them
    // "the council's own systems" while the laptop hero, on the same figures, said Obsidian
    set('ps-a', a.head); set('ps-a-s', a.sub + '<span class="ps-a-f">' + (window.MS_OBS_CLOSED ? 'Obsidian' + ((window.MS_PERMS || {}).obsidianX ? ' X' : '') + '\'s forward paper record, before costs.' : S.cob ? 'Forward paper record of the council\'s own systems, before costs: no new trade since ' + S.cob + ', when the council moved to the Obsidian desk.' : 'Forward paper record, main systems, before costs.') + '</span>');
    var W = T.W, M = T.M; if (W && M) set('ps-s-today', 'week ' + rT(W.R) + ' · month ' + rT(M.R));
    sums();
  }
  function drawOpen() {
    var Lv = window.MS_LIVE, F = window.FLOAT, ul = $('ps-o-list'); if (!Lv || !ul) return;
    var n = F ? F.open : 0, sh = F ? F.sh : 0, S = stopped(), H = window.msHomeLive(), HF = H && H.F, G = H ? openRows(H.items) : [];
    if (window.msLost && window.msLost()) { ul.removeAttribute('aria-busy'); set('ps-o-list', '<li class="ps-none">The open trades could not be loaded. The page keeps trying.</li>'); set('ps-o-n', ''); set('ps-c-a', 'The open trades could not be loaded'); set('ps-c-s', 'The page keeps trying.'); return; }
    if (H) { ul.removeAttribute('aria-busy');
    set('ps-o-list', G.length ? G.slice(0, 3).map(rowHTML).join('') : '<li class="ps-none">No open positions right now.</li>'); }
    set('ps-o-n', HF ? (HF.open ? pl(HF.open, 'trade') + ' · floating <b class="' + cls(HF.liveTot || 0) + '">' + rT(HF.liveTot || 0) + '</b>' : sh ? (S.sh ? 'only shadows from before 3 Dec' : 'none of our own') : '') : '');
    var all = $('ps-o-all'); if (all) { all.hidden = G.length <= 3 && !sh; all.textContent = sh ? 'All ' + (n + sh) + ' open trades (' + sh + ' shadow, ' + (S.sh ? 'run to their exit' : 'followed on paper') + ')' : 'All open trades'; }
    // Council overview: the same answer above the list
    var word = n ? pl(n, 'trade') + ' open' : 'No trade of ours is open';
    set('ps-c-a', word + (n ? '<small>floating <b class="' + cls(F.liveTot || 0) + '">' + rT(F.liveTot || 0) + '</b> · at risk ' + (F.risk || 0).toFixed(1) + 'R</small>' : ''));
    set('ps-c-s', sh ? pl(sh, 'shadow trade') + (S.sh ? ' from before the shadow systems stopped on 3 Dec 2026, run to their exit: <b class=' : ' followed on paper (setups a rule blocked): <b class=') + '"' + cls((F.tot || 0) - (F.liveTot || 0)) + '">' + rT((F.tot || 0) - (F.liveTot || 0)) + '</b> floating.' : 'Paper trading only.');
    var act = $('ms-active'), mb = $('ps-act-more'), card = $('ms-active-card');
    if (act && mb && card) { var k = act.querySelectorAll(':scope > li:not(.empty)').length, all2 = card.hasAttribute('data-ps-all'); mb.hidden = k <= 3; mb.textContent = all2 ? 'Show the first three' : 'Show all ' + k + ' with their details'; mb.setAttribute('aria-expanded', String(all2)); }
    sums();
  }
  function drawNeed() {
    var el = $('ps-need'), C = window.MS_COUNCIL; if (!el || !C || !C.at) return;
    var nb = $('ms-cn-n-review'), losses = nb ? parseInt(nb.textContent, 10) || 0 : 0, owner = document.documentElement.dataset.role === 'owner';
    var L = needs(C, owner, losses, Date.now() / 1000), onlyLoss = L.length === 1 && losses > 0;
    if (!L.length && unread(C, owner)) { el.dataset.n = '0'; set('ps-need-t', 'Not checked'); set('ps-need-s', 'The council\'s data did not load. The page keeps trying.'); return; }
    el.dataset.n = String(L.length); el.setAttribute('href', owner ? '#council/week' : '#council/overview');
    set('ps-need-t', L.length ? (L.length === 1 ? '1 thing waits on you' : L.length + ' things wait on you') : 'Nothing waits on you');
    set('ps-need-s', esc(L.length ? L.join(' · ') : owner ? 'No Coach proposal, decaying system or data problem.' : 'No data problem.'));
    var go = $('ps-go'); if (go) go.hidden = [].filter.call(go.children, function (a) { return getComputedStyle(a).display !== 'none'; }).length < 2 && R.dataset.phone === 'simple';
  }
  // one-line summaries of the folded Home sections, copied from what each section already shows
  function sums() {
    var tx = function (id) { var e = $(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
    var mk = document.querySelector('#h-mk-row .h-mk-i:not(.h-mk-sk)'), mkT = '';
    if (mk) { var q = function (s) { var e = mk.querySelector(s); return e ? e.textContent.trim() : ''; }; mkT = [q('.h-mk-t b'), q('.h-mk-p b'), q('.h-mk-t em')].filter(Boolean).join(' '); }
    var S = { 'ps-s-mk': mkT, 'ps-s-setup': tx('h-head'), 'ps-s-ring': tx('h-ring-n'), 'ps-s-ready': tx('h-ready') };
    for (var id in S) { var e = $(id); if (e && S[id] && e.textContent !== S[id]) e.textContent = S[id]; }
    // a fold row follows its section: no row for a section the page keeps hidden (no data yet, not on this site)
    [].forEach.call(document.querySelectorAll('.ps-fold[data-ps-for]'), function (b) { var t = document.querySelector('[data-ps="' + b.dataset.psFor + '"]'); if (t) { if (!t.id) t.id = 'ps-t-' + b.dataset.psFor; b.setAttribute('aria-controls', t.id); if (b.hidden !== t.hidden) b.hidden = t.hidden; if (obs && !t._pso && !b.classList.contains('ps-dyn')) { t._pso = 1; obs.observe(t, { attributes: true, attributeFilter: ['hidden'] }); } } });
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target : null; if (!t) return;
    if (R.dataset.phone === 'simple' && t.closest('#v-mosha, #v-ict, #v-profile')) setTimeout(desks, 400);   // a card renamed by what was tapped (the Mosha desk's language)
    var f = t.closest('.ps-fold[data-ps-for]');
    if (f) { var secs = document.querySelectorAll('[data-ps="' + f.dataset.psFor + '"]'); if (!secs.length) return; var open = !secs[0].hasAttribute('data-ps-open');   // one row may fold several parts (the Trades tiles and curve)
      [].forEach.call(secs, function (sec) { if (open) sec.setAttribute('data-ps-open', ''); else sec.removeAttribute('data-ps-open'); }); f.setAttribute('aria-expanded', String(open));
      if (f._psk) { if (open) OPENED[f._psk] = 1; else delete OPENED[f._psk]; }
      if (open) setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, 0);   // a chart drawn while folded has no width
      return; }
    if (t.closest('#ps-act-more')) { var card = $('ms-active-card'); if (card) { if (card.hasAttribute('data-ps-all')) card.removeAttribute('data-ps-all'); else card.setAttribute('data-ps-all', ''); drawOpen(); } return; }
    var sw = t.closest('#ps-sw button[data-v]'); if (sw && window.msPhoneView) { window.msPhoneView(sw.dataset.v); window.scrollTo(0, 0); return; }
    // second pass: Charts "More", "Show all" on the Trades table and the Scanner, "only the ones to review"
    var cm = t.closest('#ps-ch-more'); if (cm) { var V = $('v-charts'), on = V && !V.hasAttribute('data-ps-more'); if (V) { if (on) V.setAttribute('data-ps-more', ''); else V.removeAttribute('data-ps-more'); } cm.setAttribute('aria-expanded', String(!!on)); return; }
    var mb = t.closest('#ps-tr-more, #ps-sc-more, #ps-st-more'); if (mb) { var host = mb.closest('.card'); if (host) { if (host.hasAttribute('data-ps-all')) host.removeAttribute('data-ps-all'); else host.setAttribute('data-ps-all', ''); } lists(); return; }
    if (t.closest('#ps-r-todo')) { var cur = document.querySelector('#ms-loss-f button[data-todo="1"]'), was = !!cur && cur.getAttribute('aria-pressed') === 'true', go = document.querySelector('#ms-loss-f button[data-todo="' + (was ? '0' : '1') + '"]'); if (go) go.click(); drawReview(); }
  });
  // The long desk views (ICT, Mosha, Profile): every card but the ones a person comes for folds to a row with the card's own
  // heading. The rows are put in only while the simple view is on and taken out again with it, so the page of a wider screen
  // or of the Full view is the page as it was. A card the account may not see (its own gate hides it) gets no row.
  var DESKS = [
    { v: 'v-ict', sel: '.card.ict-card', keep: function (c) { return c.classList.contains('ict-open-c') || c.id === 'ict-sig'; } },
    { v: 'v-mosha', sel: '.card', keep: function (c) { var teach = R.dataset.mosha === 'teach' && R.dataset.role !== 'owner'; return c.id === 'mo-teach' || c.id === 'mo-lessons' || c.id === 'mo-todo' || (!teach && (c.id === 'mo-rec' || c.id === 'mo-sopr' || c.id === 'mo-open')); } },
    // the Profile left this list on 5 Dec 2026: its section tabs are the index, one section shown at a time
    // second pass. Council panes: a row has two lines (heading, one line of what the card holds)
    { v: 'ms-cp-systems', sel: '.card', two: 1, keep: function (c) { return c.id === 'ms-sys-book'; } },   // which systems trade live: open and first
    { v: 'ms-cp-week', sel: '.card', two: 1, keep: function (c) { return c.classList.contains('wk-dec'); } }
  ];
  var OPENED = {};   // rows the person opened, by view and heading: a desk that draws its cards again (LIT) keeps them open
  function titleOf(c, two) {
    var h = c.querySelector('.ict-h, .ms-k, h2, h3, summary'), t = '', s = '';
    if (h) { var sp = h.matches('.ms-k') ? (h.querySelector(':scope > span, :scope > h2, :scope > h3') || h) : h, n = sp.firstChild;
      while (n && !(n.nodeType === 3 && n.nodeValue.trim()) && !(n.nodeType === 1 && !/^(SMALL|BUTTON|A|INPUT|SELECT)$/.test(n.tagName) && n.textContent.trim())) n = n.nextSibling;
      t = n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; var sm = sp.querySelector('small'); s = sm ? sm.textContent.replace(/\s+/g, ' ').trim() : ''; }
    if (!t) t = (c.getAttribute('aria-label') || '').trim();
    if (two) { if (!s && h) { var s2 = h.querySelector(':scope > small'); s = s2 ? s2.textContent : ''; }
      var lv = c.querySelector('.sb-sum, .dc-sum, .ex-sum, .fw-sum, .tr-sum'); if (lv && getComputedStyle(lv).display === 'none') lv = null;   // never a line the account's own gate hides
      var X = rowText(t, s, lv ? lv.textContent : ''); return { t: X.t, s: X.s, h: h, live: lv }; }
    return { t: t.replace(/[·:\s]+$/, '').slice(0, 44), s: s.replace(/^[·\s]+/, '').slice(0, 80), h: h };
  }
  var seq = 0, obs = typeof MutationObserver === 'function' ? new MutationObserver(function (L) { L.forEach(function (m) { var k = m.target.getAttribute('data-ps'), b = k ? document.querySelector('.ps-fold[data-ps-for="' + k + '"]') : null; if (b && b.hidden !== m.target.hidden) b.hidden = m.target.hidden; if (k === 'vet') vetSum(); }); }) : null;
  function rowOf(c) { var k = c.getAttribute('data-ps'); return k ? document.querySelector('.ps-dyn[data-ps-for="' + k + '"]') : null; }
  // a card that is drawn late (its heading arrives with its data) folds in the same frame it is drawn: the observer runs before
  // the next paint, so nothing is seen open and then folded (it used to fold 120 ms later, a layout shift on the ICT desk).
  // Should another script and this one ever answer each other in a loop, it falls back to the timer.
  var late = 0, runs = 0, runsT = 0, obs2 = typeof MutationObserver === 'function' ? new MutationObserver(function () {
    var now = typeof performance === 'object' ? performance.now() : Date.now(); if (now - runsT > 500) { runsT = now; runs = 0; }
    if (++runs <= 12) desks(); else { clearTimeout(late); late = setTimeout(desks, 120); } }) : null;
  function desks() {
    var simple = R.dataset.phone === 'simple';
    DESKS.forEach(function (D) {
      var v = $(D.v); if (!v) return;
      if (!simple) { [].forEach.call(v.querySelectorAll('.ps-dyn'), function (b) { var c = document.querySelector('[data-ps="' + b.dataset.psFor + '"]'); if (c) { c.removeAttribute('data-ps'); c.removeAttribute('data-ps-open'); } b.remove(); }); return; }
      if (obs2 && !v._psw) { v._psw = 1; obs2.observe(v, { childList: true, subtree: !!D.deep }); }   // cards a desk draws later
      // 6 Dec 2026 (speed): every card is read first (its row, its gate, its heading), then the rows are put in. A row put in
      // between two reads made the browser work out the whole page's styles again for the next card's getComputedStyle: one
      // style pass per card, about 0.6 s of a phone's first second on Home. A row only hides its own card, so the reads are the same.
      var C = [].filter.call(v.querySelectorAll(D.sel), function (c) { return !c.closest('dialog') && !c.parentElement.closest('.card') && !c.closest('details.c-dex'); });
      var P = C.map(function (c, i) { var b = rowOf(c), skip = !b && (c.hasAttribute('data-ps') || D.keep(c, i) || (!c.hidden && getComputedStyle(c).display === 'none')); return { b: b, skip: skip, T: skip ? null : titleOf(c, D.two) }; });
      C.forEach(function (c, i) {
        var b = P[i].b; if (b && b.nextElementSibling !== c) c.parentNode.insertBefore(b, c);   // the desk moved the card (the teacher's order): its row follows
        if (P[i].skip) return;
        var T = P[i].T; if (!T.t) { if (obs2 && !c._psw) { c._psw = 1; obs2.observe(c, { childList: true }); } return; }   // a card still empty: looked at again when it is drawn
        if (!b) { var key = 'd' + (++seq); if (!c.id) c.id = 'ps-t-' + key; c.setAttribute('data-ps', key);
          b = document.createElement('button'); b.type = 'button'; b.className = 'ps-only ps-fold ps-dyn' + (D.two ? ' ps-two' : '') + (c.classList.contains('adm') ? ' adm' : '') + (c.classList.contains('own') ? ' own' : ''); b.dataset.psFor = key; b._psk = D.v + '|' + T.t;   /* the row keeps its card's gate */ b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', c.id);
          b.innerHTML = '<span></span><span class="ps-f-s"></span>'; b.hidden = c.hidden; c.parentNode.insertBefore(b, c); if (OPENED[b._psk]) { c.setAttribute('data-ps-open', ''); b.setAttribute('aria-expanded', 'true'); }
          if (obs2 && T.live) obs2.observe(T.live, { childList: true, characterData: true, subtree: true });
          if (obs) obs.observe(c, { attributes: true, attributeFilter: ['hidden'] });
          if (obs2 && !c.parentNode._psw) { c.parentNode._psw = 1; obs2.observe(c.parentNode, { childList: true }); }
          if (obs2 && T.h) obs2.observe(T.h, { childList: true, characterData: true, subtree: true }); }   // a heading that is rewritten (the Mosha desk in French) renames its row
        if (b.firstChild.textContent !== T.t) b.firstChild.textContent = T.t; if (b.lastChild.textContent !== T.s) b.lastChild.textContent = T.s;
      });
    });
  }
  addEventListener('hashchange', function () { setTimeout(desks, 600); setTimeout(desks, 2500); });
  function sync() { desks(); var simple = R.dataset.phone === 'simple'; [].forEach.call(document.querySelectorAll('#ps-sw button[data-v]'), function (b) { b.setAttribute('aria-pressed', String((b.dataset.v === 'simple') === simple)); }); }
  document.addEventListener('ms:phone', function () { sync(); drawNeed(); try { window.dispatchEvent(new Event('resize')); } catch (e) {} });
  document.addEventListener('ms:today', drawToday);
  document.addEventListener('ms:live', drawOpen);
  document.addEventListener('ms:council', function () { drawNeed(); sums(); drawReview(); drawToday(); drawOpen(); drawTrades(); });   // the stop notes read config (6 Dec 2026)
  // ── second pass: Trades, This week, Review, and the two "Show all" lists ──
  var FEW = { 3: 'three', 4: 'four', 5: 'five' };
  function lists() {
    [['ps-tr-more', '#ms-c-trades > tr[data-tid]', 5, 'trades', window.MS_TRADES && window.MS_TRADES.rows, 'latest'], ['ps-sc-more', '#ms-scan > a', 4, 'markets', 0, 'first'], ['ps-st-more', '#ms-trades > .ms-trade', 3, 'possible trades', 0, 'first']].forEach(function (L) {
      var b = $(L[0]), host = b && b.closest('.card'); if (!b) return; var k = document.querySelectorAll(L[1]).length, all = host.hasAttribute('data-ps-all');
      var tx = all ? 'Show the ' + L[5] + ' ' + FEW[L[2]] : 'Show all ' + Math.max(k, L[4] || 0) + ' ' + L[3]; if (b.hidden !== (k <= L[2])) b.hidden = k <= L[2]; if (b.textContent !== tx) b.textContent = tx; b.setAttribute('aria-expanded', String(all)); });
  }
  function drawTrades() { var a = tradesAnswer(window.MS_TRADES); if (!a) return; var S = stopped(), tb = (window.MS_TRADES || {}).tab;
    // 6 Dec 2026: the kicker says the record stopped (council systems on the Obsidian switch, shadows on 3 Dec)
    var stp = tb === 'shadow' ? (S.sh ? '3 Dec 2026' : '') : tb === 'all' ? '' : S.cob;
    set('ps-t-k', esc(a.k) + (stp ? ' · <b>stopped ' + esc(stp) + '</b>' : '')); set('ps-t-a', a.head); set('ps-t-s', a.sub); set('ps-s-tnum', esc(a.fold)); lists(); }
  function drawWeek() { var a = weekAnswer(window.MS_WEEK_NOW, window.MS_WEEK_DEC); if (!a) return; set('ps-w-k', esc(a.k)); set('ps-w-a', a.head); set('ps-w-s', a.sub); set('ps-s-wnum', esc(a.fold)); }
  function drawReview() {
    var nb = $('ms-cn-n-review'), el = $('ps-r-a'), C = window.MS_COUNCIL; if (!nb || !el || !C || !C.at) return;
    var n = parseInt(nb.title, 10) || parseInt(nb.textContent, 10) || 0, a = reviewAnswer(n); set('ps-r-a', a.head); set('ps-r-s', a.sub);
    var b = $('ps-r-todo'), cur = document.querySelector('#ms-loss-f button[data-todo="1"]'), on = !!cur && cur.getAttribute('aria-pressed') === 'true';
    if (b) { b.hidden = !n && !on; b.textContent = on ? 'Show every loss again' : 'Show only the ones to review'; b.setAttribute('aria-pressed', String(on)); }
  }
  document.addEventListener('ms:trades', drawTrades);
  document.addEventListener('ms:week', drawWeek);
  if (typeof MutationObserver === 'function') {
    var o3 = new MutationObserver(lists); ['ms-c-trades', 'ms-scan', 'ms-trades'].forEach(function (id) { var e = $(id); if (e) o3.observe(e, { childList: true }); });
    var nb0 = $('ms-cn-n-review'); if (nb0) new MutationObserver(drawReview).observe(nb0, { childList: true, characterData: true, subtree: true });
    var px = $('ms-td-price'), kv = $('ps-s-kv'); if (px && kv) new MutationObserver(function () { var v = px.textContent.trim(); if (v !== '—' && kv.textContent !== v) kv.textContent = v; }).observe(px, { childList: true, characterData: true, subtree: true });
  }
  sync(); sums(); drawToday(); drawOpen(); drawNeed(); drawTrades(); drawWeek(); drawReview(); lists();
  setTimeout(function () { sums(); drawNeed(); desks(); drawReview(); lists(); }, 2500);
})();
