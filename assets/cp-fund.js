// Charts Pro: the facts behind the chart's market (9 Dec 2026; owner: "when a user choose a currency ... should show data that affect the
// currency ... that can help the user decide"). A "Facts" tab beside the watchlist: what moves each currency of the market, who sets its
// policy, the releases to watch, how it has cycled, and the newest headlines, from GET /api/desk-facts (owner only for now: the tab
// never appears for anyone else). Background and news only: no forecast, no advice, no order, no setting.
(function () {
  'use strict';
  if (window.CP_FUND || !document.addEventListener) return; window.CP_FUND = 1;
  var wl, box, tabs, cur = '', shown = false, cache = {};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function sec(title, items) {
    if (!items || !items.length) return null; var s = el('section', 'fx-s'); s.appendChild(el('h4', '', title));
    var ul = el('ul'); items.forEach(function (i) { ul.appendChild(el('li', '', i)); }); s.appendChild(ul); return s;
  }
  function when(a) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(a || ''); if (!m) return ''; return Number(m[3]) + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m[2]) - 1]; }
  function day(a) { return when(a) || a || ''; }
  function num(n) { return typeof n === 'number' ? n.toLocaleString('en-GB') : String(n); }
  function nth(n) { var v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')); }
  function nowLines(c) {
    var out = [], po = c.policy;
    if (po) out.push((c.code === 'EUR' ? 'Deposit rate: ' : 'Policy rate: ') + (po.range ? po.range[0] + ' to ' + po.range[1] : po.rate) + '%, as of ' + day(po.asOf) + (po.changed ? '; last changed on ' + day(po.changed) + (po.prev != null ? (po.prev < po.rate ? ', up' : ', down') + ' by ' + Math.abs(Math.round((po.rate - po.prev) * 100)) / 100 + ' points' : '') : '') + '.');
    if (c.rate) {
      if (c.rate.next) out.push('Next ' + c.rate.name + ' decision: ' + day(c.rate.next.at) + (c.rate.next.expected ? ', expected ' + c.rate.next.expected : '') + (c.rate.next.before ? ' (before: ' + c.rate.next.before + ')' : '') + '.');
      else if (c.rate.lastPrint) { var lp = c.rate.lastPrint; out.push('Last ' + c.rate.name + ' decision: ' + (lp.actual ? lp.actual + ' on ' + day(lp.at) + '.' : day(lp.at) + (lp.expected ? ', ' + lp.expected + ' was expected' : '') + (lp.before ? ' (before: ' + lp.before + ')' : '') + '. ' + (po && po.asOf > lp.at.slice(0, 10) ? 'The rate above includes it.' : 'The desk\'s calendar does not hold the result.'))); }
      else out.push('No decision for this bank is on the calendar the desk holds.');
    }
    var p = c.positioning;
    if (p) {
      out.push(p.who.charAt(0).toUpperCase() + p.who.slice(1) + ' are net ' + (p.net >= 0 ? 'long ' : 'short ') + num(Math.abs(p.net)) + ' futures contracts (' + nth(p.pct) + ' percentile of the last ' + Math.round(p.pctWeeks / 52) + ' years), as of ' + day(p.asOf) + '; ' + (p.chg1 >= 0 ? 'up ' : 'down ') + num(Math.abs(p.chg1)) + ' on the week.');
      if (p.quote) out.push('Note: ' + p.quote + '.');
    }
    (c.yields || []).forEach(function (y) { out.push(y.name + ': ' + y.value + '% (' + day(y.on) + ').'); });
    return out;
  }
  function draw(j) {
    box.textContent = '';
    if (!j || !j.known) { box.appendChild(el('p', 'fx-n', 'The desk holds no background for this market yet.')); return; }
    j.currencies.forEach(function (c) {
      var d = el('details', 'fx-c'); d.open = true; var h = el('summary'); h.appendChild(el('b', '', c.code)); h.appendChild(el('span', '', ' ' + c.name)); d.appendChild(h);
      d.appendChild(el('p', 'fx-b', 'Set by the ' + c.bank + ', about ' + c.meets + ' meetings a year.'));
      var nl = sec('Where it stands', nowLines(c)); if (nl) d.appendChild(nl);
      [sec('What moves it', c.drivers), sec('Who matters', c.institutions), sec('Releases to watch', c.releases)].forEach(function (s) { if (s) d.appendChild(s); });
      if (c.cycle) { var cy = el('section', 'fx-s'); cy.appendChild(el('h4', '', 'How it has cycled')); cy.appendChild(el('p', '', c.cycle)); d.appendChild(cy); }
      var hv = c.halving; if (hv && hv.last) {
        var y = el('section', 'fx-s'); y.appendChild(el('h4', '', 'Halving cycle'));
        y.appendChild(el('p', '', 'The last halving was on ' + hv.last.date + ' (' + hv.monthsSince + ' months ago). The next is estimated for ' + hv.next.estimate + '. ' + hv.stage + '.'));
        y.appendChild(el('p', 'fx-n', hv.note)); d.appendChild(y);
      }
      var hs = (c.headlines || []).map(function (x) { return (x.source ? x.source + ': ' : '') + x.title + (x.at ? ' (' + when(x.at) + ')' : ''); });
      var s2 = sec('Newest headlines', hs); if (s2) d.appendChild(s2); else d.appendChild(el('p', 'fx-n', 'No recent headline names ' + c.code + '.'));
      box.appendChild(d);
    });
    if (j.gold && j.gold.length) { var g = sec("The desk's own readings for gold", j.gold.map(function (x) { return x.claim + (x.p != null ? ' (stated chance ' + Math.round(x.p * 100) + '%)' : ''); })); if (g) box.appendChild(g); }
    box.appendChild(el('p', 'fx-n', 'Background and news to read alongside the chart. Not advice, not a forecast: the desk does not say what a market will do.'));
  }
  function load() {
    if (!shown || !cur) return; var k = cur, had = cache[k]; if (had) draw(had.j); if (had && Date.now() - had.at < 6e5) return;
    if (!had) { box.textContent = ''; box.appendChild(el('p', 'fx-n', 'Reading the desk…')); }
    // the answer is drawn only while its market is still the one on the chart; one that did not come is said to have failed, and asked for again
    fetch('/api/desk-facts?market=' + encodeURIComponent(k), { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { cache[k] = { j: j, at: Date.now() }; if (k === cur && shown) draw(j); }).catch(function () { if (k === cur && shown && !had) lost(); });
  }
  function lost() {
    box.textContent = ''; box.appendChild(el('p', 'fx-n', 'The facts could not be read just now.'));
    var b = el('button', 'fx-try', 'Try again'); b.type = 'button'; b.addEventListener('click', load); box.appendChild(b);
  }
  function toggle(on) {
    shown = on; wl.classList.toggle('fx-on', on); tabs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String((b.dataset.t === 'fx') === on)); });
    box.hidden = !on; if (on) load();
  }
  function build() {
    wl = document.getElementById('cp-wl'); if (!wl || wl.querySelector('.fx-tabs')) return;
    var css = el('style'); css.textContent =
      '.fx-tabs{display:flex;gap:4px;padding:8px 10px 0}.fx-tabs button{flex:1;min-height:32px;border:1px solid var(--au-line);border-radius:8px;background:transparent;color:var(--au-ink-2);font:500 12px/1 var(--cp-font);cursor:pointer}' +
      '.fx-tabs button[aria-pressed="true"]{background:color-mix(in srgb,var(--au-accent) 14%,transparent);color:var(--au-ink-1);border-color:var(--au-accent)}' +
      '.fx-try{min-height:32px;padding:0 12px;border:1px solid var(--au-line);border-radius:8px;background:transparent;color:var(--au-ink-1);font:500 12px/1 var(--cp-font);cursor:pointer}.fx-box{flex:1 1 auto;overflow-y:auto;padding:8px 12px 72px;font-size:13px;line-height:1.45;color:var(--au-ink-1)}.cp-wl.fx-on>.cp-wl-h,.cp-wl.fx-on>.cp-wl-c,.cp-wl.fx-on>ul,.cp-wl.fx-on>.cp-wl-n{display:none}' +
      '.fx-c{margin-bottom:10px}.fx-c summary{cursor:pointer;min-height:32px;display:flex;align-items:center;gap:4px}.fx-s h4{margin:10px 0 3px;font-size:12px;font-weight:600;color:var(--au-ink-2)}.fx-s ul{margin:0;padding:0;list-style:none}.fx-s li{margin:0 0 4px;padding-left:12px;position:relative}.fx-s li::before{content:\'\';position:absolute;left:2px;top:.6em;width:4px;height:4px;border-radius:50%;background:var(--au-ink-3)}.fx-s p,.fx-b{margin:0 0 4px}.fx-n{margin:6px 0;font-size:12px;color:var(--au-ink-3)}';
    document.head.appendChild(css);
    tabs = el('div', 'fx-tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Side panel');
    [['wl', 'Watchlist'], ['fx', 'Facts']].forEach(function (t) { var b = el('button', '', t[1]); b.type = 'button'; b.dataset.t = t[0]; b.setAttribute('aria-pressed', String(t[0] === 'wl')); b.addEventListener('click', function () { toggle(t[0] === 'fx'); }); tabs.appendChild(b); });
    box = el('div', 'fx-box'); box.hidden = true; box.setAttribute('aria-live', 'polite');
    wl.insertBefore(tabs, wl.firstChild); wl.appendChild(box);
    var li = wl.querySelector('li.cur[data-k]'); if (li && !cur) cur = li.dataset.k;   // the first market may have been drawn before this script ran
  }
  document.addEventListener('cp:market', function (e) { var k = e.detail && e.detail.k; if (k && k !== cur) { cur = k; load(); } });
  window.addEventListener('online', function () { load(); });
  function start() {
    if (!/^https?:$/.test(location.protocol) || /github\.io$/.test(location.hostname)) return;
    var me = window.MX_ME || fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return (j && j.account) || null; }, function () { return null; });
    me.then(function (a) { if (a && a.u === 'owner') build(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
