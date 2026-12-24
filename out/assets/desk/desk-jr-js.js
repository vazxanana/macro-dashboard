// The decision journal (23 Nov 2026; research/proposals/2026-11-20-discretion.md): the owner (and members with the desks
// permission) write down a call, TAKE or SKIP, with its levels BEFORE the outcome; the server stamps the time. The outcome is
// worked out here from OANDA candles (/md/bars) that start at or after that stamp only (assets/ms-journal.js, the same rules
// as the server's), and the card compares taken with skipped. A record of choices: nothing is sent to a broker, the council
// or the mirror, and nothing is kept in the browser.
(function () {
  if (document.documentElement.dataset.role === 'public') return;
  var API = '/api/journal', ST = { ok: false, calls: [], out: {}, side: 'buy', action: 'take', busy: false, timer: 0, pre: null };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var NAMES = { xau: 'XAU/USD', eurusd: 'EUR/USD', gbpusd: 'GBP/USD', usdjpy: 'USD/JPY', audusd: 'AUD/USD', nas100: 'NAS100', xag: 'XAG/USD' };
  var DEC = { xau: 2, eurusd: 5, gbpusd: 5, usdjpy: 3, audusd: 5, nas100: 1, xag: 3 };
  var dlg = el('dialog', 'jr'); dlg.id = 'ms-jr'; dlg.setAttribute('aria-labelledby', 'ms-jr-t');
  dlg.innerHTML = '<form method="dialog" id="ms-jr-f" novalidate><h3 id="ms-jr-t">Log a call</h3>'
    + '<p class="jr-lab">Take or skip, written down before the result. The server stamps the time; after that only a note can change. Practice only: nothing is traded.</p>'
    + '<p class="jr-lab jr-presum" id="ms-jr-pre" hidden></p>'
    + '<div class="jr-g"><label class="jr-full">Market<select id="ms-jr-mk"></select></label><label class="jr-full">Timeframe<select id="ms-jr-tf"><option>M1</option><option selected>M5</option><option>M15</option><option>M30</option><option>H1</option><option>H4</option><option>D1</option></select></label><label>Confidence<select id="ms-jr-cf"><option value="1">1 low</option><option value="2">2</option><option value="3" selected>3</option><option value="4">4</option><option value="5">5 high</option></select></label></div>'
    + '<div class="jr-seg jr-full" role="group" aria-label="Side"><button type="button" data-jr-side="buy" aria-pressed="true">Buy</button><button type="button" data-jr-side="sell" aria-pressed="false">Sell</button></div>'
    + '<div class="jr-seg" role="group" aria-label="Decision"><button type="button" data-jr-act="take" aria-pressed="true">Take</button><button type="button" data-jr-act="skip" aria-pressed="false">Skip</button></div>'
    + '<div class="jr-g jr-full"><label>Entry<input id="ms-jr-en" inputmode="decimal" autocomplete="off"></label><label>Stop<input id="ms-jr-st" inputmode="decimal" autocomplete="off"></label><label>Target<input id="ms-jr-tg" inputmode="decimal" autocomplete="off"></label></div>'
    + '<label class="jr-full">Method<input id="ms-jr-me" maxlength="40" list="ms-jr-ml" placeholder="box touch, CF, zone, barrier…" autocomplete="off"></label><datalist id="ms-jr-ml"><option value="box touch"><option value="CF"><option value="zone"><option value="barrier"><option value="EG"><option value="EF"><option value="BO"></datalist>'
    + '<label>Reason<textarea id="ms-jr-rs" maxlength="300" rows="2" placeholder="Why take it, or why skip it"></textarea></label>'
    + '<p class="jr-err" id="ms-jr-er" aria-live="polite"></p>'
    + '<div class="jr-act"><button type="button" id="ms-jr-no">Cancel</button><button type="button" class="jr-go" id="ms-jr-go">Stamp the call</button></div></form>';
  document.body.appendChild(dlg);
  Object.keys(NAMES).forEach(function (k) { var o = el('option', '', NAMES[k]); o.value = k; $('ms-jr-mk').appendChild(o); });
  // the card, at the end of Home (after "More on the desk", so the first screen is unchanged on every width)
  var card = el('section', 'jr-card'); card.id = 'ms-jr-card'; card.hidden = true; card.setAttribute('aria-labelledby', 'ms-jr-ck');
  card.innerHTML = '<h2 id="ms-jr-ck">My calls</h2><p class="jr-sum" id="ms-jr-sum">Loading…</p><ul class="jr-rows" id="ms-jr-rows"></ul>';
  var home = $('v-home'); if (home) home.appendChild(card);
  var btnEl = null;
  function placeBtn() {
    var bar = document.querySelector('#v-charts .sec-h'), sty = document.getElementById('ms-sty'); if (!bar) return;
    if (!btnEl) { btnEl = el('button', ''); btnEl.type = 'button'; btnEl.id = 'ms-jr-btn'; btnEl.hidden = !ST.ok; btnEl.title = 'Write down a take or skip before the result';
      btnEl.setAttribute('aria-label', 'Log a call'); btnEl.setAttribute('aria-haspopup', 'dialog');
      btnEl.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span class="jr-bl">Log a call</span>';
      btnEl.addEventListener('click', openDlg); }
    if (btnEl.parentNode !== bar) bar.appendChild(btnEl);
    if (sty) { var o = getComputedStyle(sty).order; if (btnEl.style.order !== o) btnEl.style.order = o; }
  }
  placeBtn(); setTimeout(placeBtn, 1500);
  var num = function (v, d) { return Number.isFinite(+v) ? (+v).toFixed(d) : ''; };
  var jn = function (k) { var v = $('ms-jr-' + k).value; if (!v.trim()) return ''; var H = window.msPaperHost, m1 = H && H.key === $('ms-jr-mk').value && H.m1(), n = window.msNum(v, m1 && m1.length ? m1[m1.length - 1].close : null); return Number.isFinite(n) ? n : v; };   // typed "4,050.5" or "4050,5" (assets/ms-num.js)
  function atrOf(bars) { if (!bars || bars.length < 15) return null; var s = 0, n = 0; for (var i = bars.length - 14; i < bars.length; i++) { var b = bars[i], p = bars[i - 1].close; s += Math.max(b.high - b.low, Math.abs(b.high - p), Math.abs(b.low - p)); n++; } return n ? s / n : null; }
  function prefill() {
    var H = window.msPaperHost, k = H && NAMES[H.key] ? H.key : $('ms-jr-mk').value, d = DEC[k];
    $('ms-jr-mk').value = k; if (!H || H.key !== k) return;
    var m1 = H.m1(), px = m1 && m1.length ? m1[m1.length - 1].close : null, a = atrOf(H.atr()); if (!px) return;
    var s = ST.side === 'sell' ? -1 : 1, r = a || px * 0.002;
    $('ms-jr-en').value = num(px, d); $('ms-jr-st').value = num(px - s * r, d); $('ms-jr-tg').value = num(px + s * 2 * r, d);
  }
  function seg(attr, v) { dlg.querySelectorAll('[' + attr + ']').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === v)); }); }
  dlg.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jr-side]'); if (b) { var was = ST.side; ST.side = b.getAttribute('data-jr-side'); seg('data-jr-side', ST.side);
      if (was !== ST.side) { var en = jn('en'), st = jn('st'), tg = jn('tg'), d = DEC[$('ms-jr-mk').value];   // mirror the levels around the entry
        if (en && st) $('ms-jr-st').value = num(2 * en - st, d); if (en && tg) $('ms-jr-tg').value = num(2 * en - tg, d); } }
    var a = e.target.closest('[data-jr-act]'); if (a) { ST.action = a.getAttribute('data-jr-act'); seg('data-jr-act', ST.action); }
  });
  // pre = a desk's own signal (assets/ms-journal.js fromRecord): its levels, timeframe and method are the record's and are not
  // typed; the small dialog asks only take or skip, a one-line reason and a confidence
  function openDlg(pre) {
    pre = pre && pre.source ? pre : null; ST.pre = pre; $('ms-jr-er').textContent = '';
    dlg.classList.toggle('jr-pre', !!pre); $('ms-jr-pre').hidden = !pre; $('ms-jr-t').textContent = pre ? 'Take or skip this signal' : 'Log a call';
    $('ms-jr-rs').rows = pre ? 1 : 2; $('ms-jr-rs').placeholder = pre ? 'One line: why take it, or why skip it' : 'Why take it, or why skip it';
    if (pre) { var d = DEC[pre.market]; ST.side = pre.side; seg('data-jr-side', pre.side); ST.action = pre.action === 'skip' ? 'skip' : 'take'; seg('data-jr-act', ST.action);
      $('ms-jr-pre').textContent = (DESK_NAMES[pre.source.desk] || pre.source.desk) + ' desk signal: ' + pre.side + ' ' + (NAMES[pre.market] || pre.market) + ' · entry ' + num(pre.entry, d) + ', stop ' + num(pre.stop, d)
        + (pre.target != null ? ', target ' + num(pre.target, d) : '') + (pre.method ? ' · ' + pre.method : '') + '. Scored from the stamp on: if price is already past the entry, the call counts once price comes back to it.';
    } else prefill();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); (pre ? $('ms-jr-rs') : $('ms-jr-me')).focus();
  }
  dlg.addEventListener('close', function () { ST.pre = null; dlg.classList.remove('jr-pre'); });
  if (window.msKeepText) window.msKeepText(dlg);
  var DESK_NAMES = { mosha: 'Mosha', eg: 'Engulfing', msnr: 'MSNR' };
  $('ms-jr-no').addEventListener('click', function () { dlg.close(); });
  $('ms-jr-go').addEventListener('click', function () {
    if (ST.busy) return; var er = $('ms-jr-er');
    var P = ST.pre;
    if (P && !$('ms-jr-rs').value.trim()) { er.textContent = 'Write one line: why take it, or why skip it.'; $('ms-jr-rs').focus(); return; }
    var body = P ? { call: { market: P.market, side: P.side, action: ST.action, entry: P.entry, stop: P.stop, target: P.target, tf: P.tf, method: P.method,
        reason: $('ms-jr-rs').value, confidence: +$('ms-jr-cf').value, source: P.source } }
      : { call: { market: $('ms-jr-mk').value, side: ST.side, action: ST.action, entry: jn('en'), stop: jn('st'), target: jn('tg'),
      tf: $('ms-jr-tf').value, method: $('ms-jr-me').value, reason: $('ms-jr-rs').value, confidence: +$('ms-jr-cf').value, source: { desk: 'charts' } } };
    ST.busy = true; er.textContent = 'Stamping…';
    fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) { ST.busy = false; if (!x.ok) { er.textContent = x.j.error || 'Not saved. Check the connection and try again.'; return; }
        er.textContent = ''; $('ms-jr-rs').value = ''; dlg.close(); ST.calls.unshift(x.j.call); draw(); outcomes(); slots(true); })
      .catch(function () { ST.busy = false; er.textContent = 'Not saved: no connection. Try again.'; });
  });
  // outcomes from candles that start at or after the stamp (OANDA mid): 5-minute candles for the first two weeks, then hourly
  // candles only from where the 5-minute ones end (J.joinBars), so a call keeps the result its first two weeks gave as it ages
  function outcomes() {
    var J = window.MS_JOURNAL; if (!J) return; var now = Math.floor(Date.now() / 1000), FINE = 14 * 86400;
    var bars = function (c, tf, from, to) { return fetch('/md/bars?sym=' + encodeURIComponent(c.market) + '&tf=' + tf + '&from=' + from + '&to=' + to, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j && Array.isArray(j.bars) ? j.bars : null; }); };
    var todo = ST.calls.filter(function (c) { var o = ST.out[c.id]; return !c.withdrawn && (!o || o.status === 'open' || o.status === 'pending'); }).slice(0, 30);
    todo.forEach(function (c) {
      bars(c, '5m', c.at, Math.min(now, c.at + FINE)).then(function (fine) {
        if (!fine) return; var o = J.outcome(c, fine);
        if (o.status === 'stop' || o.status === 'target' || now <= c.at + FINE) { ST.out[c.id] = o; draw(); return; }
        return bars(c, '1h', c.at + FINE, Math.min(now, c.at + 200 * 86400)).then(function (coarse) { if (!coarse) return; ST.out[c.id] = J.outcome(c, J.joinBars(fine, coarse, 300)); draw(); });
      }).catch(function () {});
    });
  }
  var rTxt = function (v) { return v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + 'R'; };
  function draw() {
    var J = window.MS_JOURNAL, rows = $('ms-jr-rows'), sum = $('ms-jr-sum'); rows.textContent = '';
    if (!ST.calls.length) { sum.textContent = 'No calls yet. Use "Log a call" on Charts: take or skip, before the result.'; return; }
    var joined = ST.calls.map(function (c) { var o = ST.out[c.id] || {}; return { action: c.action, method: c.method, confidence: c.confidence, status: o.status, R: o.R, withdrawn: !!c.withdrawn }; });
    if (J) { var s = J.stats(joined), a = s.all;
      sum.textContent = 'Taken ' + a.taken.n + ' (' + (a.taken.meanR == null ? '—' : rTxt(a.taken.meanR)) + ' a call) · skipped ' + a.skipped.n + ' (' + (a.skipped.meanR == null ? '—' : rTxt(a.skipped.meanR)) + ') · '
        + (a.t != null ? 't ' + a.t.toFixed(2) + ' · ' : '') + a.verdict + '. ' + s.open + ' still open, ' + s.pending + ' waiting for the entry' + (s.withdrawn ? ', ' + s.withdrawn + ' withdrawn (kept, not counted' + (s.withdrawnOut && (s.withdrawnOut.taken.n || s.withdrawnOut.skipped.n) ? '; resolved since: ' + s.withdrawnOut.taken.n + ' taken ' + rTxt(s.withdrawnOut.taken.meanR) + ' a call, ' + s.withdrawnOut.skipped.n + ' skipped ' + rTxt(s.withdrawnOut.skipped.meanR) : '') + ')' : '') + '. ' + s.note; }
    var nowS = Date.now() / 1000;
    ST.calls.slice(0, 40).forEach(function (c) {
      var o = ST.out[c.id], li = el('li', 'jr-row'), top = el('span', '');
      top.appendChild(el('b', '', (c.action === 'take' ? 'Take' : 'Skip') + ' ' + c.side + ' ' + (NAMES[c.market] || c.market)));
      top.appendChild(document.createTextNode(' ' + num(c.entry, DEC[c.market]) + ', stop ' + num(c.stop, DEC[c.market]) + (c.target != null ? ', target ' + num(c.target, DEC[c.market]) : '') + ' '));
      if (c.method) top.appendChild(el('span', 'jr-tag', c.method));
      var rr = el('span', 'jr-r' + (!c.withdrawn && o && o.R != null ? (o.R >= 0 ? ' up' : ' dn') : ''), c.withdrawn ? 'withdrawn' : o ? (o.status === 'open' ? 'open ' + rTxt(o.R) : o.status === 'target' ? 'target ' + rTxt(o.R) : o.status === 'stop' ? 'stop ' + rTxt(o.R) : o.status === 'pending' ? 'entry not reached' : '—') : 'reading…');
      li.appendChild(top); li.appendChild(rr);
      li.appendChild(el('span', 'jr-m', new Date(c.at * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC · ' + (c.tf || '') + ' · confidence ' + c.confidence + (c.reason ? ' · ' + c.reason : '') + (c.note ? ' · note: ' + c.note : '')));
      var nb = el('button', 'jr-x', c.note ? 'Change the note' : 'Add a note'); nb.type = 'button'; nb.addEventListener('click', function () { note(c); }); li.appendChild(nb);
      if (!c.withdrawn && nowS - c.at <= (ST.del || 120)) { var db = el('button', 'jr-x', 'Withdraw (first 2 minutes, stays on the record)'); db.type = 'button'; db.addEventListener('click', function () { del(c); }); li.appendChild(db); }
      rows.appendChild(li);
    });
  }
  function post(body) { return fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); }).catch(function () { return { ok: false, j: { error: 'No connection: nothing was saved. Try again.' } }; }); }   // offline it said nothing (23 Dec 2026)
  function note(c, typed) {
    if (!window.msAsk) return;
    window.msAsk('Note on this call (the call itself stays as stamped)', typed != null ? typed : c.note || '', { title: 'Note', max: 500 }).then(function (t) { if (t == null) return; post({ note: { id: c.id, text: t } }).then(function (x) { if (x.ok) { c.note = x.j.call.note; draw(); } else if (window.msAlert) window.msAlert(x.j.error || 'Not saved.').then(function () { note(c, t); }); }); });   // the text comes back
  }
  function del(c) { post({ remove: c.id }).then(function (x) { if (x.ok) { c.withdrawn = x.j.call && x.j.call.withdrawn || 1; draw(); } else if (window.msAlert) window.msAlert(x.j.error || 'Not withdrawn.'); }); }
  function load() {
    fetch(API, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
      ST.ok = !!(j && j.canWrite); if (btnEl) btnEl.hidden = !ST.ok; card.hidden = !ST.ok; if (!ST.ok) { slots(true); return; }
      ST.calls = j.calls || []; ST.del = j.deleteS; draw(); outcomes(); slots(true);
      clearInterval(ST.timer); ST.timer = setInterval(function () { if (!document.hidden) { outcomes(); draw(); } }, 120e3);
    });
  }
  // Take / Skip on the desks' own signals (23 Nov 2026): assets/mosha-sop.js and assets/desk-trades.js put an empty slot
  // (span.dc[data-dc]) on every OPEN record row and Open now card of the Mosha, Engulfing, MSNR and LIT desks; here each slot gets
  // Take and Skip (the small dialog above), or the call already made on that signal. Only once GET /api/journal answered that
  // this account may use the journal; guests never reach this script. Practice only: nothing is traded or kept in the browser.
  var SLOT_V = 0;
  function slotFill(sp) {
    var J = window.MS_JOURNAL, desk = sp.getAttribute('data-dc'), rec = null; sp.setAttribute('data-dc-v', String(SLOT_V)); sp.textContent = '';
    if (!ST.ok || !J || !J.fromRecord) return;
    try { rec = JSON.parse(sp.getAttribute('data-dc-r') || 'null'); } catch (e) { rec = null; }
    var pre = J.fromRecord(desk, rec); if (!pre) return;
    var c = J.findCall(ST.calls, desk, pre.source.id);
    if (c) { var o = ST.out[c.id];
      sp.appendChild(el('span', 'dc-done', 'Your call' + (c.withdrawn ? ' (withdrawn, kept on the record)' : '') + ': ' + (c.action === 'take' ? 'Take' : 'Skip') + ' · confidence ' + c.confidence + ' · ' + new Date(c.at * 1000).toISOString().slice(11, 16) + ' UTC'
        + (o && o.status === 'pending' ? ' · entry not reached since' : o && o.R != null ? ' · ' + (o.status === 'open' ? 'open ' : o.status + ' ') + rTxt(o.R) : '') + (c.reason ? ' · ' + c.reason : ''))); return; }
    ['take', 'skip'].forEach(function (a) { var b = el('button', 'dc-b', a === 'take' ? 'Take' : 'Skip'); b.type = 'button'; b.setAttribute('data-dc-act', a);
      b.setAttribute('aria-label', (a === 'take' ? 'Take' : 'Skip') + ' this signal: ' + pre.side + ' ' + (NAMES[pre.market] || pre.market)); sp.appendChild(b); });
  }
  function slots(all) { if (all) SLOT_V++; document.querySelectorAll('span.dc[data-dc]').forEach(function (sp) { if (sp.getAttribute('data-dc-v') !== String(SLOT_V)) slotFill(sp); }); }
  // capture phase: a Take / Skip inside an Open now card (itself a button that opens the chart) must not open the chart too
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('span.dc [data-dc-act]') : null; if (!b) return;
    e.stopPropagation(); e.preventDefault(); if (!ST.ok || !window.MS_JOURNAL) return;
    var sp = b.closest('span.dc'), rec = null; try { rec = JSON.parse(sp.getAttribute('data-dc-r') || 'null'); } catch (x) { rec = null; }
    var pre = window.MS_JOURNAL.fromRecord(sp.getAttribute('data-dc'), rec); if (!pre) return; pre.action = b.getAttribute('data-dc-act'); openDlg(pre);
  }, true);
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest && e.target.closest('span.dc')) e.stopPropagation(); }, true);
  var slotRaf = 0;
  // tick-only batches are skipped (window.msLiveOnly, the rule for page-wide observers), and nothing runs before the journal answered
  new MutationObserver(function (recs) { if (slotRaf || !ST.ok || (window.msLiveOnly && window.msLiveOnly(recs))) return; slotRaf = requestAnimationFrame(function () { slotRaf = 0; slots(false); }); })
    .observe(document.body, { childList: true, subtree: true });
  if (document.readyState === 'complete') load(); else window.addEventListener('load', load);
  window.msJournal = function () { return { ok: ST.ok, calls: ST.calls.length, out: Object.keys(ST.out).length, deskCalls: ST.calls.filter(function (c) { return c.source && c.source.desk !== 'charts'; }).length }; };
})();
