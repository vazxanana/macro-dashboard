/* The structure assistant, one file for the Desk's Charts and X Charts (moved out of the Desk page on 4 Dec 2026, step 1c of
   "the charts and chart pro should be one"). The page gives window.msStructFacts() (a value or a promise of one) and a toolbar:
   the Desk's Charts header (#v-charts .sec-h) or an element marked [data-sa-slot] (X Charts). */
// The structure assistant (22 Nov 2026, owner: "an ai assistant for the dashboard that he will focus is direction/market structure
// and cycle"). Display only: it sends the structure the charts already read on closed candles (window.msStructFacts) to
// /api/structure-assistant and shows the checked answer. It places, changes or refuses no order, moves no stop, and keeps nothing
// in the browser. Members only (hidden for guests).
(function () {
  if (document.documentElement.dataset.role === 'public') return;
  var API = '/api/structure-assistant', ST = { open: false, busy: false, info: null };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var panel = el('aside', 'sa'); panel.id = 'ms-sa'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'ms-sa-t');
  panel.innerHTML = '<div class="sa-h"><h3 id="ms-sa-t">Structure assistant</h3><button type="button" class="sa-x" id="ms-sa-x" aria-label="Close">×</button></div>'
    + '<div class="sa-b"><p class="sa-lab">AI reading, not advice, not a tested edge. Direction, market structure and the cycle, from the charts\' own reading of closed candles.</p>'
    + '<p class="sa-st" id="ms-sa-st">Checking the assistant…</p>'
    + '<div class="sa-row"><label for="ms-sa-tf">Looking at</label><select id="ms-sa-tf"><option value="">All timeframes</option><option value="1d">D1</option><option value="4h" selected>H4</option><option value="1h">H1</option><option value="15m">M15</option><option value="5m">M5</option></select>'
    + '<button type="button" class="sa-go" id="ms-sa-read">Read this market</button></div>'
    + '<label class="sa-lab" for="ms-sa-q">Or ask about the structure</label><textarea id="ms-sa-q" maxlength="300" rows="2" placeholder="e.g. Is H1 pulling back inside the H4 move?"></textarea>'
    + '<div class="sa-row"><button type="button" class="sa-ask" id="ms-sa-ask">Ask</button></div>'
    + '<div class="sa-out" id="ms-sa-out" aria-live="polite"></div>'
    + '<details id="ms-sa-fd"><summary>The facts sent</summary><pre id="ms-sa-facts">Nothing sent yet.</pre></details></div>';
  document.body.appendChild(panel);
  var $ = function (id) { return document.getElementById(id); }, out = $('ms-sa-out'), btnEl = null;
  // the toolbar button, next to Style (the toolbar is ordered by CSS: it takes Style's own order)
  function placeBtn() {
    var slot = document.querySelector('[data-sa-slot]'), bar = slot || document.querySelector('#v-charts .sec-h'), sty = slot ? null : document.getElementById('ms-sty'); if (!bar) return;
    if (!btnEl) { btnEl = el('button', ''); btnEl.type = 'button'; btnEl.id = 'ms-sa-btn'; btnEl.setAttribute('aria-controls', 'ms-sa'); btnEl.setAttribute('aria-expanded', 'false'); btnEl.title = 'Ask the AI about direction, market structure and the cycle';
      btnEl.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg><span class="sa-bl">Structure</span>';
      btnEl.setAttribute('aria-label', 'Ask about structure'); btnEl.addEventListener('click', function () { toggle(!ST.open); }); }
    if (btnEl.parentNode !== bar) { if (sty && sty.parentNode === bar) bar.insertBefore(btnEl, sty.nextSibling); else bar.appendChild(btnEl); }
    if (sty) { var o = getComputedStyle(sty).order; if (btnEl.style.order !== o) btnEl.style.order = o; }
  }
  placeBtn(); setTimeout(placeBtn, 1500); window.addEventListener('resize', function () { placeBtn(); });
  function toggle(on) {
    ST.open = on; panel.hidden = !on; if (btnEl) btnEl.setAttribute('aria-expanded', String(on));
    if (on) { loadInfo(); $('ms-sa-read').focus(); } else if (btnEl) btnEl.focus();
  }
  $('ms-sa-x').addEventListener('click', function () { toggle(false); });
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); toggle(false); } });
  window.addEventListener('hashchange', function () { if (ST.open && document.getElementById('v-charts') && location.hash.indexOf('#charts') !== 0) toggle(false); });
  function setState(text, offState) { var s = $('ms-sa-st'); s.textContent = text; s.classList.toggle('off', !!offState); }
  function loadInfo() {
    return fetch(API, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
      ST.info = j;
      if (!j) { setState('The assistant could not be reached.', true); return; }
      if (!j.enabled) { setState('The assistant is off.', true); ['ms-sa-read', 'ms-sa-ask'].forEach(function (id) { $(id).disabled = true; }); return; }
      ['ms-sa-read', 'ms-sa-ask'].forEach(function (id) { $(id).disabled = ST.busy; });
      setState(j.leftToday + ' of ' + j.perDay + ' questions left today.');
    });
  }
  var num = function (v, dec) { return (+v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
  function render(a, dec) {
    out.textContent = '';
    out.appendChild(el('p', '', a.summary));
    if (a.timeframes && a.timeframes.length) { out.appendChild(el('p', 'sa-sec', 'Top-down'));
      a.timeframes.forEach(function (t) { var r = el('div', 'sa-tf'); r.appendChild(el('b', '', t.tf)); r.appendChild(el('span', t.direction, t.direction)); r.appendChild(el('span', '', t.why)); out.appendChild(r); }); }
    if (a.cycle) { out.appendChild(el('p', 'sa-sec', 'The cycle')); out.appendChild(el('p', '', a.cycle)); }
    if (a.watch && a.watch.length) { out.appendChild(el('p', 'sa-sec', 'Levels that would change the reading'));
      a.watch.forEach(function (w) { var r = el('div', 'sa-w'); r.appendChild(el('b', '', num(w.level, dec))); r.appendChild(document.createTextNode(' · ' + w.what)); out.appendChild(r); }); }
    if (a.question) { out.appendChild(el('p', 'sa-sec', 'A question back')); out.appendChild(el('p', '', a.question)); }
  }
  // the summary while the JSON is still being written (shown at once; the checked answer replaces it)
  function partial(txt) { var m = /"summary"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(txt); if (!m) return ''; try { return JSON.parse('"' + m[1].replace(/\\$/, '') + '"'); } catch (e) { return m[1]; } }
  // the check for a person at risk, loaded here when the companion has not (its fingerprinted address is in the page's template)
  function careReady(then) {
    if (window.AureumSaturnTalk) return false;
    var t = document.querySelector('template[data-companion-module="saturn-talk"]'), src = t && t.content.querySelector('script');
    if (!src || document.getElementById('mx-care-js')) return false;
    var s = document.createElement('script'); s.id = 'mx-care-js'; s.src = src.getAttribute('src'); s.onload = s.onerror = then; document.head.appendChild(s); return true;
  }
  function ask(question) {
    if (question && careReady(function () { ask(question); })) return;
    var T = window.AureumSaturnTalk; if (T && question && T.distress(question)) { out.textContent = ''; out.appendChild(el('p', '', T.create().support(question))); return; }
    if (ST.busy) return;
    if (ST.info && !ST.info.enabled) { setState('The assistant is off.', true); return; }
    var F0 = null; try { F0 = window.msStructFacts && window.msStructFacts(); } catch (e) { F0 = null; }
    ST.busy = true; $('ms-sa-read').disabled = $('ms-sa-ask').disabled = true;
    Promise.resolve(F0).catch(function () { return null; }).then(function (F) { ST.busy = false; loadInfo(); send(F, question); });
  }
  function send(F, question) {
    if (!F || !F.facts || !F.facts.tfs || !F.facts.tfs.length) { out.textContent = ''; out.appendChild(el('p', 'sa-err', 'The charts have not read the structure yet: wait for the candles, then try again.')); return; }
    var body = { market: F.market, label: F.label, tf: $('ms-sa-tf').value || null, question: question || '', facts: F.facts, stream: true };
    $('ms-sa-facts').textContent = JSON.stringify(F.facts, null, 1);
    ST.busy = true; $('ms-sa-read').disabled = $('ms-sa-ask').disabled = true;
    out.textContent = ''; var wait = el('p', 'sa-wait', 'Reading the structure…'); out.appendChild(wait);
    var dec = F.facts.dec, buf = '', txt = '';
    var done = function (j) {
      ST.busy = false; loadInfo();
      if (!j) { out.textContent = ''; out.appendChild(el('p', 'sa-err', 'The assistant could not be reached. Try again in a minute.')); return; }
      if (j.state === 'ok' && j.answer) { render(j.answer, dec); if (j.cached) out.appendChild(el('p', 'sa-lab', 'Answered before: shown from the store.')); return; }
      out.textContent = ''; out.appendChild(el('p', 'sa-err', j.state === 'off' ? 'The assistant is off.' : (j.message || j.error || 'No answer.')));
    };
    fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      if (ct.indexOf('text/event-stream') < 0 || !r.body || !r.body.getReader) return r.json().catch(function () { return null; }).then(done);
      var rd = r.body.getReader(), dc = new TextDecoder(), last = null;
      var pump = function () { return rd.read().then(function (x) {
        if (x.done) { done(last || { state: 'error', message: 'The answer broke off. Try again in a minute.' }); return; }
        buf += dc.decode(x.value, { stream: true }); var parts = buf.split('\n\n'); buf = parts.pop();
        parts.forEach(function (p) { var line = p.replace(/^data:\s*/, ''); var o; try { o = JSON.parse(line); } catch (e) { return; }
          if (o.t === 'text') { txt += o.d || ''; var s = partial(txt); if (s) wait.textContent = s; }
          else if (o.t === 'done') last = o; });
        return pump(); }); };
      return pump();
    }).catch(function () { done(null); });
  }
  $('ms-sa-read').addEventListener('click', function () { ask(''); });
  $('ms-sa-ask').addEventListener('click', function () { var q = $('ms-sa-q').value.trim(); if (q) ask(q); else $('ms-sa-q').focus(); });
  $('ms-sa-q').addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('ms-sa-ask').click(); } });
  window.msStructAssistant = function () { return { open: ST.open, busy: ST.busy, enabled: ST.info ? !!ST.info.enabled : null }; };
})();
