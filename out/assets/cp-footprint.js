/* Order flow on X Charts (2 Jan 2027): a small panel for the crypto markets. A footprint (buying against selling at each price),
   large trades and liquidations, from Kraken's public feeds, straight from the browser, from the moment it is opened. DISPLAY ONLY:
   no order, no score, nothing stored, and it never touches the chart. window.CPFlow = { toggle(host) }, host = { coin(), tfSec() }. */
(function (root) {
  'use strict';
  const COINS = { btc: ['BTC/USD', 'PF_XBTUSD'], eth: ['ETH/USD', 'PF_ETHUSD'], sol: ['SOL/USD', 'PF_SOLUSD'], xrp: ['XRP/USD', 'PF_XRPUSD'] };
  const BIG = 25000, KEEP = 20000;   // a large trade, in dollars; trades held in memory

  // one trade from either feed, or null when it is not one
  function trade(t, ms, id, liq) {
    const p = +t.price, q = +t.qty;
    return p > 0 && q > 0 && Number.isFinite(p * q + ms) && (t.side === 'buy' || t.side === 'sell') ? { p, q, ms, id, buy: t.side === 'buy', liq: !!liq } : null;
  }
  const spot = (m) => (m && m.channel === 'trade' && Array.isArray(m.data) ? m.data.map((t) => trade(t, Date.parse(t.timestamp), 's' + t.symbol + t.trade_id)) : []).filter(Boolean);
  const futures = (m) => (!m ? [] : m.feed === 'trade_snapshot' && Array.isArray(m.trades) ? m.trades : m.feed === 'trade' && !m.event ? [m] : [])
    .filter((t) => t.type === 'liquidation').map((t) => trade(t, +t.time, 'f' + t.uid, true)).filter(Boolean);

  // the candle size in price: a round number that gives about a dozen rows
  function stepOf(range, price) {
    const raw = Math.max(range / 12, price * 1e-5), ten = 10 ** Math.floor(Math.log10(raw));
    return ten * [1, 2, 5, 10].find((m) => ten * m >= raw);
  }
  // trades folded into candles of `sec` seconds, newest first: totals, and buying and selling at each price row
  function fold(T, sec, keep) {
    const by = new Map();
    for (const t of T) { const k = Math.floor(t.ms / 1000 / sec) * sec; (by.get(k) || by.set(k, []).get(k)).push(t); }
    return [...by.keys()].sort((a, b) => b - a).slice(0, keep).map((time) => {
      const L = by.get(time); let hi = -Infinity, lo = Infinity, buy = 0, sell = 0;
      for (const t of L) { hi = Math.max(hi, t.p); lo = Math.min(lo, t.p); if (t.buy) buy += t.q; else sell += t.q; }
      const step = stepOf(hi - lo, hi), rows = new Map();
      for (const t of L) { const n = Math.floor(t.p / step + 1e-9), r = rows.get(n) || rows.set(n, { buy: 0, sell: 0 }).get(n); r[t.buy ? 'buy' : 'sell'] += t.q; }
      return { time, buy, sell, step, rows: [...rows.keys()].sort((a, b) => b - a).map((n) => ({ price: n * step, ...rows.get(n) })) };
    });
  }

  const api = { spot, futures, fold, stepOf };
  if (typeof module !== 'undefined') module.exports = api;
  if (!root.document) return;

  let H, el, coin = '', socks = [], T = [], L = [], seen = new Set(), timer = 0, dirty = true, live = false, tf = 0;
  const amt = (v) => (v >= 1000 ? Math.round(v).toLocaleString('en-GB') : +v.toPrecision(3) + '');
  const px = (v, step) => v.toLocaleString('en-GB', { minimumFractionDigits: Math.max(0, -Math.floor(Math.log10(step) + 1e-9)), maximumFractionDigits: 8 });
  const clock = (ms) => new Date(ms).toLocaleTimeString('en-GB');
  const usd = (t) => '$' + amt(t.p * t.q);

  function take(list) {
    for (const t of list) {
      if (seen.has(t.id)) continue;
      seen.add(t.id); (t.liq ? L : T).push(t); dirty = true;
    }
    if (T.length > KEEP) T.splice(0, T.length - KEEP);
    if (L.length > 50) L.splice(0, L.length - 50);
    if (seen.size > KEEP * 2) seen = new Set([...seen].slice(-KEEP));
  }
  function open(url, sub, read, main) {
    const s = { main };
    const connect = () => {
      const ws = s.ws = new WebSocket(url);
      ws.onopen = () => { ws.send(JSON.stringify(sub)); if (main) { live = true; dirty = true; } };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } take(read(m)); };
      ws.onclose = () => { if (s.done) return; if (main) { live = false; dirty = true; } s.again = setTimeout(connect, 3000); };
    };
    connect(); socks.push(s);
  }
  function stop() {
    for (const s of socks) { s.done = true; clearTimeout(s.again); s.ws.close(); }
    socks = []; T = []; L = []; seen = new Set(); live = false; coin = '';
  }
  function follow() {
    const k = H.coin();
    if (k !== coin) {
      stop(); coin = k; dirty = true;
      if (COINS[k]) {
        open('wss://ws.kraken.com/v2', { method: 'subscribe', params: { channel: 'trade', symbol: [COINS[k][0]], snapshot: true } }, spot, true);
        open('wss://futures.kraken.com/ws/v1', { event: 'subscribe', feed: 'trade', product_ids: [COINS[k][1]] }, futures);
      }
    }
    if (dirty) { dirty = false; draw(); }
  }

  const list = (rows, none) => (rows.length ? `<ul class="ct-plan">${rows.join('')}</ul>` : `<p class="ct-n">${none}</p>`);
  function body() {
    if (!COINS[coin]) return '<p class="ct-n">Order flow is for Bitcoin, Ether, Solana and XRP. Open one of those charts.</p>';
    const C = fold(T, tf, 6), c = C[0];
    const seg = `<div class="ct-seg">${[60, 300].map((v) => `<button type="button" data-tf="${v}" aria-pressed="${tf === v}">${v / 60}m candles</button>`).join('')}</div>`;
    const note = `<p class="ct-n">${live ? 'Kraken trades since you opened this.' : 'Connecting to Kraken…'} For reading only: no order-flow rule tested here has paid its costs.</p>`;
    if (!c) return seg + note;
    const delta = (x) => `<b class="${x.buy >= x.sell ? 'up' : 'dn'}">${x.buy >= x.sell ? '+' : '−'}${amt(Math.abs(x.buy - x.sell))}</b>`;
    const big = T.filter((t) => t.p * t.q >= BIG).slice(-6).reverse();
    return seg + note
      + `<h4>This candle, from ${clock(c.time * 1000)}</h4><table class="cf-t"><thead><tr><th>Sold</th><th>Price</th><th>Bought</th></tr></thead><tbody>${c.rows.map((r) => `<tr><td class="${r.sell > r.buy ? 'dn' : ''}">${amt(r.sell)}</td><th>${px(r.price, c.step)}</th><td class="${r.buy > r.sell ? 'up' : ''}">${amt(r.buy)}</td></tr>`).join('')}</tbody></table>`
      + `<h4>Bought minus sold</h4>${list(C.map((x) => `<li><span>${clock(x.time * 1000)}</span>${delta(x)}</li>`), '')}`
      + `<h4>Large trades, $25,000 and over</h4>${list(big.map((t) => `<li><span>${clock(t.ms)} ${t.buy ? 'Buy' : 'Sell'}</span><b class="${t.buy ? 'up' : 'dn'}">${usd(t)}</b></li>`), 'None yet.')}`
      + `<h4>Liquidations, Kraken futures</h4>${list(L.slice(-6).reverse().map((t) => `<li><span>${clock(t.ms)} ${t.buy ? 'Shorts' : 'Longs'}</span><b class="${t.buy ? 'up' : 'dn'}">${usd(t)}</b></li>`), 'None yet.')}`;
  }
  function draw() {
    const at = el.querySelector('.ct-b')?.scrollTop || 0, on = document.activeElement?.dataset, key = on && el.contains(document.activeElement) ? (on.tf ? `[data-tf="${on.tf}"]` : '.ct-x') : '';
    el.innerHTML = `<header><b>Order flow</b><span class="ct-demo">${coin.toUpperCase()}</span><button type="button" class="ct-x" aria-label="Close order flow">×</button></header><div class="ct-b">${body()}</div>`;
    el.querySelector('.ct-b').scrollTop = at;
    if (key) el.querySelector(key)?.focus();
  }
  function hide() { el.hidden = true; clearInterval(timer); stop(); }
  root.CPFlow = {
    toggle(host) {
      H = host;
      if (!el) {
        el = document.createElement('section'); el.id = 'cp-flow'; el.className = 'cp-trade'; el.hidden = true; el.setAttribute('aria-label', 'Order flow');
        el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('ct-x')) return hide(); tf = +b.dataset.tf; draw(); });
        const css = document.createElement('style');
        css.textContent = '#cp-flow .cf-t{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#cp-flow .cf-t th,#cp-flow .cf-t td{padding:3px 6px;text-align:center;border-top:1px solid var(--au-line)}#cp-flow .cf-t thead th{color:var(--au-ink-2);font-weight:500}';
        document.head.append(css); document.body.append(el);
      }
      if (!el.hidden) return hide();
      for (const id of ['cp-trade', 'cp-broker']) { const x = document.getElementById(id); if (x) x.hidden = true; }
      const w = document.getElementById('cp-wl'); el.classList.toggle('on-wl', !!(w && w.offsetWidth));
      tf = H.tfSec() >= 300 ? 300 : 60; el.hidden = false; coin = null; follow(); timer = setInterval(follow, 500);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
