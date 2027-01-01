/* The owner's Saxo SIMULATOR account on X Charts (1 Jan 2027): a small panel beside the chart. It only asks: api/_saxo.js
   sizes, checks and sends, and every order carries its stop. window.CPSaxo = { mount(host), toggle() }. */
(function (root) {
  'use strict';
  const ON = ['xau', 'nas100'];
  let H, el, state = null, busy = '', err = '', said = '', ticket = '', D = { side: 'buy', stop: '', target: '', risk: '0.25', day: '3' };
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (v) => { const n = Number(String(v).replace(',', '.').trim()); return String(v).trim() && Number.isFinite(n) ? n : null; };
  const mk = () => H.S.cells[H.S.act].k;
  const last = () => { const c = H.act(); if (!c || c.replay || c.past || c.stale) return null; const B = H.shown(c); return B.length ? B[B.length - 1].close : null; };
  const newTicket = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))).replace(/\+/g, '-').replace(/\//g, '_');

  async function ask(body) {
    const r = await fetch('/api/saxo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin', signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || 'Saxo could not be reached');
    return j;
  }
  async function run(what, body) {
    if (busy || !H.allowed()) return;
    busy = what; err = ''; said = ''; draw();
    try { const j = await ask(body); state = { ...state, ...j }; if (j.result) said = j.result.note; }
    catch (e) { err = e.name === 'TimeoutError' ? 'No answer. Check your Saxo account before sending again.' : e.message; }
    busy = ''; draw();
  }
  function send() {
    const px = last(), stop = num(D.stop), target = num(D.target);
    if (!px) { err = 'Waiting for a price.'; return draw(); }
    if (!stop) { err = 'Every trade needs a stop.'; return draw(); }
    const t = ticket || newTicket(); ticket = '';
    run('send', { action: 'place', ticket: t, market: mk(), side: D.side, stop, target, px, riskBps: Math.round(num(D.risk) * 100), dayBps: Math.round(num(D.day) * 100) });
  }
  const field = (k, label, mode) => `<label>${label}<input type="text" inputmode="${mode || 'decimal'}" data-f="${k}" value="${esc(D[k])}"></label>`;
  function trades() {
    const L = (state && state.trades) || [];
    if (!L.length) return '';
    return `<h4>Trades sent from here</h4><ul>${L.slice(0, 6).map((t) => `<li class="ct-t"><div class="ct-th"><b>${t.side === 'buy' ? 'Buy' : 'Sell'} ${esc(H.C.labelOf(t.market))}</b><span>${esc(t.status)}</span></div><small>${t.amount ?? ''} · stop ${t.stop ?? 'none'}${t.target != null ? ' · target ' + t.target : ''}${t.note ? ' · ' + esc(t.note) : ''}</small>${t.status === 'open' ? `<div class="ct-f"><label>New stop or target<input type="text" inputmode="decimal" data-new="${esc(t.ticket)}"></label></div><div class="ct-act"><button type="button" data-move="stop" data-t="${esc(t.ticket)}">Move stop</button><button type="button" data-move="target" data-t="${esc(t.ticket)}">Move target</button><button type="button" data-close="${esc(t.ticket)}">Close</button></div>` : ''}</li>`).join('')}</ul>`;
  }
  function body() {
    if (!state) return '<p class="ct-n" role="status">Checking Saxo…</p>';
    if (state.state === 'setup') return '<p class="ct-n">Saxo is not set up yet. Add SAXO_APP_KEY, SAXO_APP_SECRET and SAXO_TOKEN_KEY to the site’s server.</p>';
    if (state.state === 'connect') return '<p class="ct-n">Sign in to your Saxo simulator account.</p><a class="ct-go" href="/api/saxo?connect=1">Connect Saxo</a>';
    const k = mk(), px = last();
    const form = !ON.includes(k) ? '<p class="ct-n">Saxo takes gold and the Nasdaq 100 here. Open one of those charts.</p>' : `
      <div class="ct-sides" role="group" aria-label="Side">${['buy', 'sell'].map((s) => `<button type="button" class="ct-${s}" data-side="${s}" aria-pressed="${D.side === s}">${s === 'buy' ? 'Buy' : 'Sell'}</button>`).join('')}</div>
      <div class="ct-f">${field('stop', 'Stop')}${field('target', 'Target (optional)')}${field('risk', 'Risk a trade, %')}${field('day', 'Daily loss limit, %')}</div>
      <p class="ct-hint">A market order, now${px ? ', near ' + px : ''}. The stop goes with it.</p>
      <button type="button" class="ct-go ct-${D.side}" data-a="send"${busy ? ' disabled' : ''}>${busy === 'send' ? 'Sending…' : 'Send to Saxo simulator'}</button>`;
    return form + trades() + '<button type="button" class="ct-q" data-a="off">Disconnect Saxo</button>';
  }
  function draw() {
    if (!el || el.hidden) return;
    const f = document.activeElement, keep = el.contains(f) && f.dataset.f;
    el.innerHTML = `<header><b>Saxo ${esc(H.C.labelOf(mk()))}</b><span class="ct-demo">Simulator</span><button type="button" class="ct-x" data-a="hide" aria-label="Close the Saxo panel">×</button></header>
      <div class="ct-b">${err ? `<p class="ct-n bad" role="alert">${esc(err)}</p>` : ''}${said ? `<p class="ct-n" role="status">${esc(said)}</p>` : ''}${body()}</div>`;
    if (keep) el.querySelector(`[data-f="${keep}"]`)?.focus({ preventScroll: true });
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'hide') el.hidden = true;
    else if (b.dataset.side) { D.side = b.dataset.side; draw(); }
    else if (b.dataset.a === 'send') send();
    else if (b.dataset.a === 'off') run('off', { action: 'disconnect' });
    else if (b.dataset.close) run('close', { action: 'close', ticket: b.dataset.close });
    else if (b.dataset.move) {
      const price = num(el.querySelector(`[data-new="${b.dataset.t}"]`)?.value || '');
      if (!price) { err = 'Type the new price.'; return draw(); }
      run('move', { action: 'move', ticket: b.dataset.t, [b.dataset.move]: price, px: last() });
    }
  }
  root.CPSaxo = {
    mount(h) {
      H = h; if (el) return;
      el = document.createElement('section'); el.id = 'cp-saxo'; el.className = 'cp-trade'; el.hidden = true; el.setAttribute('aria-label', 'Saxo simulator');
      el.addEventListener('click', click); el.addEventListener('input', (e) => { if (e.target.dataset.f) D[e.target.dataset.f] = e.target.value; });
      document.body.append(el);
    },
    toggle() { el.hidden = !el.hidden; if (el.hidden) return; const x = document.getElementById('cp-trade'); if (x) x.hidden = true; draw(); run('book', { action: 'book' }); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
