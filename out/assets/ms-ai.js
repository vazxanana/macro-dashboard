/* "AI services" on the owner's Profile (24 Dec 2026, owner: "add more free ai api"): which free service answers, what is left of today's
   free allowance, and one test question each. Reads and tests through /api/ai-status (owner only). It never holds, shows or takes a key:
   a key is saved as a secret where the site is hosted. Loaded when the card comes on screen (template #ms-ai-src). */
(function () {
  'use strict';
  var box = document.getElementById('ms-ai-b'); if (!box) return;
  var SAY = { ready: 'Ready', 'needs-key': 'Needs a free key', 'needs-model': 'Not set up', 'not-connected': 'Not connected' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function get(body) {
    return fetch('/api/ai-status', { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'It could not be read.'); return j; }); });
  }
  function row(s, on) {
    var r = el('div', 'ds-r ai-r' + (s.state === 'ready' && on ? '' : ' off')), n = el('div', 'ds-n'); n.appendChild(el('b', '', s.label));
    n.appendChild(el('small', '', s.state === 'ready' ? (s.calls ? s.calls + (s.calls === 1 ? ' question' : ' questions') + ' today, ' + s.leftPct + '% of the free allowance left' : 'Not asked yet today') : s.state === 'needs-key' ? 'Save the key as the secret ' + s.keyName : 'The site has no model set for it'));
    r.appendChild(n); r.appendChild(el('span', 'ai-st', on || s.state !== 'ready' ? SAY[s.state] || s.state : 'Switched off'));
    var act = el('div', 'ds-on');
    if (s.state === 'ready' && on) { var b = el('button', 'ms-tbtn', 'Test'); b.type = 'button'; b.setAttribute('aria-label', 'Test ' + s.label);
      b.addEventListener('click', function () { b.disabled = true; msg.textContent = 'Asking ' + s.label + '…';
        get({ test: s.id }).then(function (j) { draw(j.status); msg.textContent = j.ok ? s.label + ' answered in ' + (j.ms / 1000).toFixed(1) + ' s.' : s.label + ' did not answer: ' + j.why + '.'; }, function (e) { b.disabled = false; msg.textContent = e.message; }); });
      act.appendChild(b); }
    else if (s.state === 'needs-key' && /^https:\/\//.test(s.signup || '')) { var a = el('a', 'ms-tbtn', 'Get a key'); a.href = s.signup; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Get a free key from ' + s.label); act.appendChild(a); }
    r.appendChild(act); return r;
  }
  var list = el('div', 'ds-t'), msg = el('p', 'ms-note'); msg.setAttribute('role', 'status');
  function draw(j) {
    list.textContent = ''; (j.services || []).forEach(function (s) { list.appendChild(row(s, j.on)); });
    if (!j.on) list.insertBefore(el('p', 'ms-note', 'The free AI services are switched off.'), list.firstChild);
    else if (!j.counted) list.insertBefore(el('p', 'ms-note', 'The daily count could not be read, so nothing is sent until it can.'), list.firstChild);
  }
  // the nightly test (25 Dec 2026, api/_ai-quality.js): how many of the fixed questions were answered right
  function test(q) {
    if (!q) return el('p', 'ms-note', 'The nightly test has not finished a run yet. It asks eight fixed questions after 02:00 UTC and checks the answers.');
    var t = 'Nightly test, ' + new Date(q.day + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ': ' + q.good + ' of ' + q.of + ' right' + (q.before == null ? '' : ' (' + q.before + ' the time before)') + '.';
    return el('p', 'ms-note', t + (q.failed && q.failed.length ? ' Not right: ' + q.failed.map(function (f) { return f.name + ' (' + f.why + ')'; }).join('; ') + '.' : ''));
  }
  function load() {
    get().then(function (j) { box.textContent = ''; draw(j); box.appendChild(list); box.appendChild(msg); box.appendChild(test(j.quality));
      box.appendChild(el('p', 'ms-note', 'Asked from the top down: when one is full or down, the next one answers. They are used by the companion, the desk assistant, the structure assistant, Astraea’s drafts and the trade review. They get what you type and the desk’s public figures and paper results. Speech, chart pictures and the journal coach go to Cloudflare only, and the coach gets the names of groups and their share of the losses. Balances, account numbers and passwords are never sent.')); },
    function (e) { box.textContent = ''; box.appendChild(el('p', 'ms-note', e.message)); var b = el('button', 'ms-tbtn', 'Try again'); b.type = 'button'; b.addEventListener('click', load); box.appendChild(b); });
  }
  load();
})();
