/* The owner's practice accounts at brokers, on X Charts (1 Jan 2027): one small panel beside the chart, for Saxo's simulator,
   tastytrade's sandbox, OANDA's practice account, a Capital.com demo account, Deribit's test site and a MetaTrader demo account. It only asks: api/_saxo.js and api/_tasty.js size, check and send, and every order carries its stop.
   window.CPBroker = { mount(host), toggle(broker) }. */
(function (root) {
  'use strict';
  const BROKERS = {
    saxo: { name: 'Saxo', demo: 'Simulator', api: '/api/saxo', on: ['xau', 'nas100'], only: 'Saxo takes gold and the Nasdaq 100 here. Open one of those charts.',
      setup: 'Saxo is not set up yet. Add SAXO_APP_KEY, SAXO_APP_SECRET and SAXO_TOKEN_KEY to the site’s server.',
      connect: '<p class="ct-n">Sign in to your Saxo simulator account.</p><a class="ct-go" href="/api/saxo?connect=1">Connect Saxo</a>',
      send: 'Send to Saxo simulator', hint: 'A market order, now', off: true },
    oanda: { name: 'OANDA', demo: 'Practice', api: '/api/oanda', on: ['xau', 'nas100'], only: 'OANDA takes gold and the Nasdaq 100 here. Open one of those charts.',
      setup: 'OANDA is not set up yet. Add OANDA_PRACTICE_TOKEN to the site’s server.',
      connect: '<p class="ct-n">OANDA refused the saved key. Make a new practice token and replace OANDA_PRACTICE_TOKEN.</p>',
      send: 'Send to OANDA practice', hint: 'A market order, now', off: false },
    capital: { name: 'Capital.com', demo: 'Demo', api: '/api/capital', on: ['xau', 'nas100'], only: 'Capital.com takes gold and the Nasdaq 100 here. Open one of those charts.',
      setup: 'Capital.com is not set up yet. Add CAPITAL_API_KEY, CAPITAL_IDENTIFIER and CAPITAL_PASSWORD to the site’s server.',
      connect: '<p class="ct-n">Capital.com refused the saved key. Make a new demo API key and replace the three CAPITAL_ values.</p>',
      send: 'Send to Capital.com demo', hint: 'A market order, now', off: false },
    deribit: { name: 'Deribit', demo: 'Test', api: '/api/deribit', on: ['btc', 'eth', 'sol', 'xrp'], only: 'Deribit takes Bitcoin, Ether, Solana and XRP here. Open one of those charts.',
      setup: 'Deribit is not set up yet. Add DERIBIT_CLIENT_ID and DERIBIT_CLIENT_SECRET to the site’s server.',
      connect: '<p class="ct-n">Deribit refused the saved key. Make a new test key and replace DERIBIT_CLIENT_ID and DERIBIT_CLIENT_SECRET.</p>',
      send: 'Send to Deribit test', hint: 'A market order, now', off: false },
    mt: { name: 'MetaTrader', demo: 'Demo', api: '/api/mt', on: ['xau', 'nas100'], only: 'MetaTrader takes gold and the Nasdaq 100 here. Open one of those charts.',
      setup: 'MetaTrader is not set up on the site’s server.',
      connect: (s) => `<p class="ct-n">Not connected. On your computer, once:</p><ol class="ct-n"><li>Download the program: <a href="/mt/XChartsBridge.mq5" download>MetaTrader 5</a> or <a href="/mt/XChartsBridge.mq4" download>MetaTrader 4</a>.</li><li>In MetaTrader: File, Open Data Folder, MQL5 (or MQL4), Experts. Put it there, open it in MetaEditor and press Compile.</li><li>Tools, Options, Expert Advisors: allow WebRequest for ${esc(location.origin)}</li><li>Drag it onto one chart of a demo account, paste the key, and allow algo trading.</li></ol><div class="ct-f"><label>Your key (keep it private)<input type="text" readonly value="${esc(s.key)}"></label></div><div class="ct-act"><button type="button" data-a="check">Check again</button><button type="button" data-a="newkey">New key</button></div>`,
      send: 'Send to MetaTrader demo', hint: 'A market order, within a few seconds', off: false },
    tasty: { name: 'tastytrade', demo: 'Sandbox', api: '/api/tasty', on: ['mgc', 'mnq'], only: 'tastytrade takes micro gold (MGC) and micro Nasdaq (MNQ) here. Open one of those charts.',
      setup: 'tastytrade is not set up yet. Add TASTY_CLIENT_SECRET and TASTY_REFRESH_TOKEN to the site’s server.',
      connect: '<p class="ct-n">tastytrade refused the saved key. Make a new sandbox grant and replace TASTY_REFRESH_TOKEN.</p>',
      send: 'Send to tastytrade sandbox', hint: 'Front-month contract, at market', more: ' The chart is delayed, so a fill far from your plan is closed.', off: false },
  };
  let B = BROKERS.saxo;
  let H, el, state = null, busy = '', err = '', said = '', ticket = '', again = 0, D = { side: 'buy', stop: '', target: '', risk: '0.25', day: '3' };
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (v) => { const n = Number(String(v).replace(',', '.').trim()); return String(v).trim() && Number.isFinite(n) ? n : null; };
  const mk = () => H.S.cells[H.S.act].k;
  const last = () => { const c = H.act(); if (!c || c.replay || c.past || c.stale) return null; const B = H.shown(c); return B.length ? B[B.length - 1].close : null; };
  const newTicket = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))).replace(/\+/g, '-').replace(/\//g, '_');

  async function ask(body) {
    const r = await fetch(B.api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin', signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || B.name + ' could not be reached');
    return j;
  }
  async function run(what, body) {
    if (busy || !H.allowed()) return;
    busy = what; err = ''; said = ''; draw();
    const at = B;
    try { const j = await ask(body); if (at === B) { state = { ...state, ...j }; if (j.result) said = j.result.note; } }
    catch (e) { err = e.name === 'TimeoutError' ? `No answer. Check your ${at.name} account before sending again.` : e.message; }
    busy = ''; draw();
    // MetaTrader takes an order a few seconds later: look again while something is waiting
    clearTimeout(again);
    if (at === B && !el.hidden && !err && (state?.trades || []).some((t) => t.status === 'queued' || t.status === 'sent' || /waiting/i.test(t.note || ''))) again = setTimeout(() => run('book', { action: 'book' }), 3000);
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
    return `<h4>Trades sent from here</h4><ul>${L.slice(0, 6).map((t) => `<li class="ct-t"><div class="ct-th"><b>${t.side === 'buy' ? 'Buy' : 'Sell'} ${esc(H.C.labelOf(t.market))}</b><span>${esc(t.status)}</span></div><small>${esc(t.amount)} · stop ${esc(t.stop ?? 'none')}${t.target != null ? ' · target ' + esc(t.target) : ''}${t.note ? ' · ' + esc(t.note) : ''}</small>${t.status === 'open' ? `<div class="ct-f"><label>New stop or target<input type="text" inputmode="decimal" data-new="${esc(t.ticket)}"></label></div><div class="ct-act"><button type="button" data-move="stop" data-t="${esc(t.ticket)}">Move stop</button><button type="button" data-move="target" data-t="${esc(t.ticket)}">Move target</button><button type="button" data-close="${esc(t.ticket)}">Close</button></div>` : ''}</li>`).join('')}</ul>`;
  }
  function body() {
    if (!state) return `<p class="ct-n" role="status">Checking ${B.name}…</p>`;
    const how = `<p class="ct-n"><a href="/brokers#${Object.keys(BROKERS).find((k) => BROKERS[k] === B)}" target="_blank" rel="noopener">How to set up ${B.name}</a></p>`;
    if (state.state === 'setup') return `<p class="ct-n">${B.setup}</p>` + how;
    if (state.state === 'connect') return (typeof B.connect === 'function' ? B.connect(state) + trades() : B.connect) + how;
    const k = mk(), px = last();
    const form = !B.on.includes(k) ? `<p class="ct-n">${B.only}</p>` : `
      <div class="ct-sides" role="group" aria-label="Side">${['buy', 'sell'].map((s) => `<button type="button" class="ct-${s}" data-side="${s}" aria-pressed="${D.side === s}">${s === 'buy' ? 'Buy' : 'Sell'}</button>`).join('')}</div>
      <div class="ct-f">${field('stop', 'Stop')}${field('target', 'Target (optional)')}${field('risk', 'Risk a trade, %')}${field('day', 'Daily loss limit, %')}</div>
      <p class="ct-hint">${B.hint}${px ? ', near ' + px : ''}. The stop goes with it.${B.more || ''}</p>
      <button type="button" class="ct-go ct-${D.side === 'sell' ? 'sell' : 'buy'}" data-a="send"${busy ? ' disabled' : ''}>${busy === 'send' ? 'Sending…' : B.send}</button>`;
    return form + trades() + how + (B.off ? '<button type="button" class="ct-q" data-a="off">Disconnect Saxo</button>' : '');
  }
  function draw() {
    if (!el || el.hidden) return;
    const f = document.activeElement, keep = el.contains(f) && f.dataset.f;
    el.innerHTML = `<header><b>${B.name} ${esc(H.C.labelOf(mk()))}</b><span class="ct-demo">${B.demo}</span><button type="button" class="ct-x" data-a="hide" aria-label="Close the ${B.name} panel">×</button></header>
      <div class="ct-b">${err ? `<p class="ct-n bad" role="alert">${esc(err)}</p>` : ''}${said ? `<p class="ct-n" role="status">${esc(said)}</p>` : ''}${body()}</div>`;
    if (keep) el.querySelector(`[data-f="${keep}"]`)?.focus({ preventScroll: true });
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'hide') el.hidden = true;
    else if (b.dataset.side) { D.side = b.dataset.side; draw(); }
    else if (b.dataset.a === 'send') send();
    else if (b.dataset.a === 'check') run('book', { action: 'book' });
    else if (b.dataset.a === 'newkey') run('newkey', { action: 'newkey' });
    else if (b.dataset.a === 'off') run('off', { action: 'disconnect' });
    else if (b.dataset.close) run('close', { action: 'close', ticket: b.dataset.close });
    else if (b.dataset.move) {
      const price = num(el.querySelector(`[data-new="${b.dataset.t}"]`)?.value || '');
      if (!price) { err = 'Type the new price.'; return draw(); }
      run('move', { action: 'move', ticket: b.dataset.t, [b.dataset.move]: price, px: last() });
    }
  }
  root.CPBroker = {
    mount(h) {
      H = h; if (el) return;
      el = document.createElement('section'); el.id = 'cp-broker'; el.className = 'cp-trade'; el.hidden = true; el.setAttribute('aria-label', 'Broker practice account');
      el.addEventListener('click', click); el.addEventListener('input', (e) => { const k = e.target.dataset.f; if (k === 'stop' || k === 'target' || k === 'risk' || k === 'day') D[k] = e.target.value; });
      document.body.append(el);
    },
    toggle(id) { const next = BROKERS[id]; if (next !== B) { B = next; state = null; err = said = ticket = ''; D = { ...D, stop: '', target: '' }; el.hidden = true; busy = ''; } el.hidden = !el.hidden; if (el.hidden) return; const x = document.getElementById('cp-trade'); if (x) x.hidden = true; draw(); run('book', { action: 'book' }); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
