// Home's two safety cards (24 Dec 2026, owner: "build them all, starting with the broker warning"). Display only: nothing here places,
// sizes, changes or closes a trade.
//   1. The broker warning (owner): the council's cTrader jobs stopped. Read from health.json (council/datahealth.mjs) and, for the live
//      account's snapshot, live/account.json. It says since when, why, and what to do.
//   2. All open risk: every open trade of the accounts linked on Home (the live stream of assets/ms-tj.js, event `ms:bal`), what the
//      broker's own readings give if every stop were hit now, a trade without a stop, and trades that are one bet (the same side of one
//      currency). Demo and live money, and different currencies, are never added together. An unknown figure is said, never counted as 0.
// The pure parts (broker, legs, risk, bets) are exported for tests/desk-guard.test.mjs.
(function (root) {
  'use strict';
  const KEYS = ['CTRADER_CLIENT_ID', 'CTRADER_CLIENT_SECRET', 'CTRADER_ACCESS_TOKEN', 'CTRADER_REFRESH_TOKEN'];
  // the forex week: closed from Friday 22:00 to Sunday 22:00 UTC (an hour wide of both clocks)
  const fxOpen = (t) => { const d = new Date(t), h = d.getUTCDay() * 24 + d.getUTCHours(); return h >= 23 && h < 117; };

  // what stopped, from the monitor's file. null = nothing to say. `live`: live/account.json; `liveOn`: false when the owner switched it off
  function broker({ health, live, liveOn, now = Date.now() }) {
    const M = health && health.feeds && health.feeds.files && health.feeds.files.markets, at = Date.parse(health && health.at);
    if (!M || !isFinite(at) || now - at > 3 * 36e5) return null;   // an old report proves nothing about now (the council's own stall pill covers that)
    const bad = Object.entries(M).filter(([k, m]) => /^ctrader\/(mirror|account)/.test(k) && m && m.status === 'bad').map(([k, m]) => ({ k, ...m }));
    const lt = Date.parse(live && live.at), liveOld = liveOn !== false && isFinite(lt) && fxOpen(now) && now - lt > 2 * 36e5;
    if (!bad.length && !liveOld) return null;
    const age = bad.map((m) => +m.ageMin).filter((x) => isFinite(x)), since = [...(age.length ? [at - Math.max(...age) * 60e3] : []), ...(liveOld ? [lt] : [])];
    const said = bad.flatMap((m) => (m.issues || []).map((i) => String(i.detail || ''))).join(' '), none = /not configured/i.test(said);
    const why = none ? 'keys' : /invalid_grant|access.?token|not authori[sz]ed|unauthori[sz]ed|re-?link|refresh token/i.test(said) ? 'approval' : /could not reach|timed? ?out|socket|ECONN/i.test(said) ? 'broker' : '';
    return { demo: bad.length > 0, live: liveOld, since: since.length ? Math.min(...since) : null, why, keys: none ? KEYS.filter((k) => said.includes(k.slice(0, -2))) : [] };
  }

  // the sides a trade takes: buying EUR/USD is long the euro and short the dollar; gold bought is long metals and short the dollar
  const CCY = 'USD|EUR|GBP|JPY|CHF|AUD|NZD|CAD|SGD|HKD|SEK|NOK|DKK|PLN|MXN|ZAR|TRY|CNH|CZK|HUF';
  const SHARES = /^(NAS|US|USTEC|NDX|SPX|SP|DJ|DAX|DE|GER|UK|FTSE|JP|JPN|EU|STOXX|FRA|AUS|HK)\D{0,4}(100|500|30|2000|40|225|50|200|TEC)/;
  const COIN = /^(BTC|ETH|SOL|XRP|LTC|ADA|DOGE|BNB)/;
  function legs(symbol, side) {
    const s = String(symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), d = side === 'buy' ? 1 : side === 'sell' ? -1 : 0; if (!s || !d) return [];
    if (SHARES.test(s)) return [['shares', d]];
    if (COIN.test(s)) return [['crypto', d]];
    const x = /^(XAU|XAG|XPT|XPD|GOLD|SILVER)/.exec(s); if (x) { const q = new RegExp('(' + CCY + ')').exec(s.slice(x[0].length)); return [['metals', d], [q ? q[1] : 'USD', -d]]; }
    const f = new RegExp('^(' + CCY + ')(' + CCY + ')').exec(s); return f && f[1] !== f[2] ? [[f[1], d], [f[2], -d]] : [];
  }
  const NAME = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', CHF: 'the franc', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CAD: 'the Canadian dollar', metals: 'metals', shares: 'share indices', crypto: 'crypto' };
  // trades that win and lose together: two or more markets on the same side of one thing. A group inside a bigger one is not said twice
  function bets(P) {
    const by = new Map();
    for (const p of P) for (const [k, d] of legs(p.symbol, p.side)) { const key = k + (d > 0 ? '+' : '-'); if (!by.has(key)) by.set(key, { on: k, d, trades: [] }); by.get(key).trades.push(p); }
    const L = [...by.values()].filter((g) => new Set(g.trades.map((p) => p.symbol)).size > 1).sort((a, b) => b.trades.length - a.trades.length || (a.on === 'USD' ? -1 : b.on === 'USD' ? 1 : 0));
    const out = []; for (const g of L) if (!out.some((o) => g.trades.every((p) => o.trades.includes(p)))) out.push(g);
    return out.map((g) => ({ ...g, text: (g.d > 0 ? 'for ' : 'against ') + (NAME[g.on] || g.on), loss: g.trades.every((p) => p.atStop != null) ? g.trades.reduce((s, p) => s + p.atStop, 0) : null }));
  }
  // one group for each kind of money: live before demo, by currency
  function risk(accounts) {
    const G = new Map(), lost = [];
    for (const a of accounts || []) {
      if (a.error) { lost.push(a); continue; }
      if (!Array.isArray(a.positions)) { if (a.open) lost.push(a); continue; }   // open trades whose details did not come
      const k = (a.live ? '0' : '1') + (a.currency || ''); if (!G.has(k)) G.set(k, { live: !!a.live, ccy: a.currency || null, balance: 0, accounts: 0, trades: [] });
      const g = G.get(k); g.accounts++; g.balance = a.balance == null || g.balance == null ? null : g.balance + a.balance; for (const p of a.positions) g.trades.push({ ...p, login: a.login });
    }
    const list = [...G.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, g]) => g).filter((g) => g.trades.length).map((g) => {
      const known = g.trades.filter((p) => p.sl != null && p.atStop != null), bare = g.trades.filter((p) => p.sl == null), atStop = known.reduce((s, p) => s + p.atStop, 0);
      return { ...g, bare, unknown: g.trades.length - known.length - bare.length, atStop: known.length ? atStop : null, pct: known.length && g.balance > 0 ? atStop / g.balance * 100 : null, floating: g.trades.every((p) => p.pnl != null) ? g.trades.reduce((s, p) => s + p.pnl, 0) : null, bets: bets(g.trades) };
    });
    return { list, lost, trades: list.reduce((s, g) => s + g.trades.length, 0) };
  }
  const api = { broker, legs, bets, risk, fxOpen };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DeskGuard = api;
  const D = root.document; if (!D || !D.getElementById('v-home')) return;

  const $ = (id) => D.getElementById(id), esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const owner = () => (root.MS_ACCT && root.MS_ACCT.role) === 'owner' && D.documentElement.dataset.role !== 'public';
  const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const money = (v, c, sign) => { if (v == null || !isFinite(v)) return 'not known'; if (Math.abs(v) < 0.005) v = 0; const n = Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), S = { USD: '$', GBP: '£', EUR: '€' }[c]; return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + (S ? S + n : n + (c ? ' ' + c : '')); };
  const when = (t) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const long = (ms) => { const h = ms / 36e5; return h < 1.5 ? Math.max(1, Math.round(ms / 60e3)) + ' minutes' : h < 48 ? Math.round(h) + ' hours' : Math.round(h / 24) + ' days'; };
  const css = `#dg-warn,#dg-risk{box-sizing:border-box;min-width:0;max-width:100%}
#dg-warn[hidden],#dg-risk[hidden]{display:none!important}
#v-home #dg-warn{margin:0 0 14px;padding:16px 18px;border-radius:18px;border:1.5px solid var(--sell,#b3261e);background:var(--au-solid,var(--card,#fff));color:var(--ink,#15171c);font-size:14px;line-height:1.5}
#dg-warn h2{margin:0 0 4px;font-size:17px;line-height:1.3;display:flex;gap:9px;align-items:center;color:inherit}
#dg-warn h2 svg{flex:none;color:var(--sell,#b3261e)}
#dg-warn p{margin:0;max-width:75ch}#dg-warn p+p{margin-top:6px}
#dg-warn details{margin-top:6px}#dg-warn summary{cursor:pointer;min-height:32px;display:flex;align-items:center;font-weight:600;text-decoration:underline;text-underline-offset:3px}
#dg-warn ol{margin:2px 0 0;padding-left:20px}#dg-warn code{font-size:12.5px;overflow-wrap:anywhere}
#v-home #dg-risk{margin:14px 0;padding:16px 18px;border-radius:18px;background:var(--au-solid,var(--card,#fff));color:var(--ink,#15171c);border:1px solid var(--line,rgba(0,0,0,.1));font-size:14px;line-height:1.45}
#dg-risk h2{margin:0 0 10px;font-size:17px}#dg-risk h3{margin:0;font-size:13px;font-weight:600}
#dg-risk .dg-g+.dg-g{margin-top:14px;padding-top:14px;border-top:1px solid var(--line,rgba(0,0,0,.1))}
#dg-risk dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:10px 18px;margin:8px 0 0}
#dg-risk dt{font-size:12.5px;color:color-mix(in srgb,currentColor 74%,transparent)}#dg-risk dd{margin:0;font-size:18px;font-weight:650;font-variant-numeric:tabular-nums}
#dg-risk dd small{display:block;font-size:12.5px;font-weight:400;color:color-mix(in srgb,currentColor 74%,transparent)}
#dg-risk .dg-b{margin:10px 0 0;padding:9px 12px;border-radius:12px;border:1px solid var(--line,rgba(0,0,0,.14))}#dg-risk .dg-b.bad{border-color:var(--sell,#b3261e)}
#dg-risk .dg-n{margin:10px 0 0;font-size:12.5px;color:color-mix(in srgb,currentColor 74%,transparent)}`;
  const put = (id, tag, before) => { let e = $(id); if (e) return e; if (!$('dg-css')) { const s = D.createElement('style'); s.id = 'dg-css'; s.textContent = css; D.head.appendChild(s); } e = D.createElement(tag); e.id = id; e.hidden = true; before(e); return e; };
  const seen = {}, html = (e, h) => { if (seen[e.id] !== h) { seen[e.id] = h; e.innerHTML = h; } };

  function drawWarn(b) {
    const v = $('v-home'), e = put('dg-warn', 'section', (x) => { x.setAttribute('role', 'alert'); x.setAttribute('aria-label', 'Broker connection'); v.insertBefore(x, v.firstElementChild); });
    if (!b) { e.hidden = true; seen['dg-warn'] = ''; e.textContent = ''; return; }
    const what = b.demo && b.live ? 'The council’s demo copies and the live account’s reading' : b.live ? 'The live account’s reading' : 'The council’s demo copies';
    const why = { keys: 'cTrader’s keys are missing from the repository’s Secrets.', approval: 'cTrader no longer accepts the approval.', broker: 'cTrader could not be reached.' }[b.why] || 'The reason is not known yet.';
    const open = e.querySelector('details') && e.querySelector('details').open;
    const re = b.link ? `<p><b>V3 cannot read your accounts.</b> ${b.link === 'reconnect' ? 'The approval you gave has run out.' : 'No account is connected.'} <a href="/live">Open Live and press Reconnect</a>.</p>` : '';
    const jobs = !(b.demo || b.live) ? '' : `<p><b>${what} stopped${b.since ? ` ${long(Date.now() - b.since)} ago (${when(b.since)})` : ''}.</b> ${why}</p>
<p>These jobs open and manage nothing until it is fixed. Check any open trade in cTrader itself.${b.link ? '' : ' V3 has its own connection and is not part of this.'}</p>`;
    html(e, `<h2><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 4 2.8 20h18.4zM12 10v4.5M12 17.5v.01"/></svg>${b.demo || b.live ? 'cTrader is not connected' : 'V3 needs you to reconnect'}</h2>${re}${jobs}
${!(b.demo || b.live) ? '' : `<details${open ? ' open' : ''}><summary>How to fix it</summary>${b.why === 'keys' ? `<ol><li>On GitHub open the repository, then Settings, Secrets and variables, Actions.</li><li>Under Secrets add ${(b.keys.length ? b.keys : KEYS).map((k) => `<code>${k}</code>`).join(', ')}. They must be Secrets, not Variables.</li><li>This card goes away by itself within about 15 minutes.</li></ol>` : b.why === 'approval' ? '<p>Approve the accounts again: <a href="#profile">Profile, Reconnect cTrader</a>.</p>' : '<p>It is tried again every minute. If this lasts more than an hour, open the council’s latest run on GitHub.</p>'}</details>`}`);
    e.hidden = false;
  }
  // `link`: the owner's own approval (V3 and the Live page) ran out; said with the council's jobs, or alone
  let link = '', jobs = null;
  const warn = () => drawWarn(jobs || link ? { ...(jobs || { demo: false, live: false, since: null, why: 'approval', keys: [] }), link } : null);
  async function loadWarn() {
    if (!owner() || root.MS_WHO !== 'owner' || !root.msData) return;   // the council's and the live jobs' connection: the owner's accounts
    const g = (f) => root.msData.json(f).catch(() => null), [health, live, cfg] = await Promise.all([g('health.json'), g('live/account.json'), g('config.json')]);
    if (health) { jobs = broker({ health, live, liveOn: cfg && cfg.live ? !!cfg.live.on : undefined }); warn(); }   // a failed read keeps what is shown
  }

  let last = null, drawn = 0, timer = 0;
  function placeRisk(e) { const small = root.matchMedia && root.matchMedia('(max-width: 640px)').matches, ps = $('ps-home'), hero = D.querySelector('#hs-home .hz-hero'); if (small && ps) ps.after(e); else if (hero) hero.after(e); else $('v-home').appendChild(e); }
  // for the companion on every page (assets/pet-desk.js): which markets are held and on which side, on this device; no size, price or account
  const KEY = [[/^(XAU|GOLD)/, 'xau'], [/^(XAG|SILVER)/, 'xag'], [/^(NAS|USTEC|US100|NDX)/, 'nas100'], [/^(SPX|US500|SP500)/, 'spx500'], [/^(US30|DJ)/, 'us30'], [/^(DE40|GER40|DAX)/, 'de40'], [/^UK100/, 'uk100'], [/^(JP225|JPN225)/, 'jp225'], [/^(BTC|ETH|SOL)USD/, 'crypto']];
  const keyOf = (s) => { const t = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), k = KEY.find(([re]) => re.test(t)); return k ? (k[1] === 'crypto' ? t.slice(0, 3).toLowerCase() : k[1]) : t.slice(0, 6).toLowerCase(); };
  function hold() {
    try { const u = JSON.parse(localStorage.getItem('ms-acct') || 'null'), A = (last && last.accounts) || []; if (!u || !u.u || (A.length && A.every((a) => a.error))) return;
      const L = new Map(); for (const a of A) if (!a.error) for (const p of a.positions || []) if (p.side === 'buy' || p.side === 'sell') L.set(keyOf(p.symbol) + p.side, [keyOf(p.symbol), p.side]);
      localStorage.setItem('mxHeld', JSON.stringify({ u: u.u, at: Date.now(), list: [...L.values()].slice(0, 30) })); } catch (e) {}
  }
  function drawRisk() {
    hold();
    drawn = Date.now(); const r = risk(last && last.linked !== false ? last.accounts : []);
    const e = put('dg-risk', 'section', (x) => { x.className = 'adm'; x.setAttribute('aria-labelledby', 'dg-r-t'); placeRisk(x); });
    if (!r.list.length) { e.hidden = true; return; }
    html(e, `<h2 id="dg-r-t">Your open risk</h2>` + r.list.map((g) => { const c = g.ccy;
      return `<div class="dg-g"><h3>${g.live ? 'Live' : 'Demo'} · ${pl(g.trades.length, 'open trade')} on ${pl(g.accounts, 'account')}</h3><dl>
<div><dt>If every stop is hit now</dt><dd>${money(g.atStop, c, true)}<small>${g.pct == null ? '' : `${g.pct < 0 ? '−' : g.pct > 0 ? '+' : ''}${Math.abs(g.pct).toFixed(1)}% of ${money(g.balance, c)}`}${g.unknown ? ` · ${pl(g.unknown, 'trade')} not measured yet` : ''}</small></dd></div>
<div><dt>Floating now</dt><dd>${money(g.floating, c, true)}</dd></div>
<div><dt>Stops</dt><dd>${g.bare.length ? pl(g.bare.length, 'trade') + ' without' : '✓ On every trade'}</dd></div></dl>
${g.bare.length ? `<p class="dg-b bad"><b>No stop:</b> ${g.bare.map((p) => `${esc(p.symbol || 'a trade')} ${p.side}`).join(', ')}. The loss has no limit; set one in cTrader.</p>` : ''}
${g.bets.slice(0, 2).map((b) => `<p class="dg-b"><b>One bet:</b> ${b.trades.map((p) => `${esc(p.symbol)} ${p.side}`).filter((x, i, L) => L.indexOf(x) === i).join(', ')} are all ${b.text}.${b.loss != null && b.loss < 0 ? ` Together ${money(b.loss, c, true)} if their stops are hit.` : ''}</p>`).join('')}</div>`; }).join('')
      + `<p class="dg-n">${r.lost.length ? `${pl(r.lost.length, 'account')} could not be read and ${r.lost.length === 1 ? 'is' : 'are'} not in these figures. ` : ''}Read from cTrader, before any gap past the stop.</p>`);
    e.hidden = false;
  }
  // the owner's accounts are the ones the Live page reads (api/ctrader-link.js `obsidian-v3-all`, read only): one short look a minute while
  // Home is on screen, closed as soon as every open trade has its figures. Members' accounts come with the chips' stream (`ms:bal`).
  const all = { ok: false, busy: false, at: 0, active: null, expiry: 0 };
  function expireRisk() {
    clearTimeout(all.expiry);
    if (!all.ok) return;
    last = null;
    const e = $('dg-risk');
    if (e) {
      html(e, '<h2 id="dg-r-t">Your open risk</h2><p role="status" class="dg-n">Account figures unavailable. Waiting for fresh prices and trades.</p>');
      e.hidden = false;
    }
    try {
      const held = JSON.parse(localStorage.getItem('mxHeld') || 'null');
      if (held && held.u === root.MS_ACCT?.u) localStorage.removeItem('mxHeld');
    } catch {}
  }
  function suspendRisk() {
    if (all.active) { all.active.abort(); all.active = null; all.busy = false; }
    all.at = 0;
    if (all.ok) expireRisk();
  }
  async function readAll() {
    if (!owner() || all.busy || D.visibilityState !== 'visible' || !$('v-home').getClientRects().length || Date.now() - all.at < 55e3) return;
    all.busy = true; all.at = Date.now(); const ac = new AbortController(), stop = setTimeout(() => ac.abort(), 12e3); let got = null; all.active = ac;
    try {
      const r = await fetch('/api/ctrader-link', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'obsidian-v3-all' }), signal: ac.signal });
      if (r.ok && !/event-stream/.test(r.headers.get('content-type') || '')) { const j = await r.json(); if (all.active !== ac) { clearTimeout(stop); return; } link = j.state === 'reconnect' || j.state === 'not-linked' ? j.state : ''; warn(); }
      else if (r.ok && r.body) {
        const rd = r.body.getReader(), dec = new TextDecoder(); let text = '';
        for (let end = false; !end;) {
          const x = await rd.read(); if (x.done) break; text += dec.decode(x.value, { stream: true }); const parts = text.split('\n\n'); text = parts.pop();
          for (const p of parts) { const m = /^data: (\{.*)$/m.exec(p); if (!m) continue; const j = JSON.parse(m[1]); if (!Array.isArray(j.accounts)) continue; got = j; end = j.accounts.every((a) => !a.error && (a.positions || []).every((q) => q.pnl != null && (q.sl == null || q.atStop != null))); }
        }
      }
    } catch (e) { /* the time ran out, or no answer: what came is used, else old figures are invalidated */ }
    clearTimeout(stop); ac.abort();
    if (all.active !== ac) return;
    all.active = null; all.busy = false;
    clearTimeout(all.expiry);
    if (!got || (got.accounts.length && got.accounts.every(a => a.error))) {
      if (got) all.ok = true;
      expireRisk(); return;
    }
    all.expiry = setTimeout(expireRisk, 85000);
    if (got) { all.ok = true; link = ''; warn(); last = { accounts: got.accounts.map((a) => ({ ...a, live: a.kind === 'live', login: a.tail, open: (a.positions || []).length })), at: Date.now() }; drawRisk(); }
  }
  root.addEventListener('ms:bal', (ev) => { if (all.ok) return; last = ev.detail; clearTimeout(timer); timer = setTimeout(drawRisk, Math.max(0, 1000 - (Date.now() - drawn))); });   // once a second is enough to read
  const small = root.matchMedia && root.matchMedia('(max-width: 640px)'); if (small && small.addEventListener) small.addEventListener('change', () => { const e = $('dg-risk'); if (e) placeRisk(e); });
  const go = () => { if (D.visibilityState !== 'visible') return suspendRisk(); if (Date.now() - warned > 110e3) { warned = Date.now(); loadWarn(); } readAll(); }; let warned = 0;
  const start = () => { if (!root.MS_ACCT) return; setTimeout(go, 600); setInterval(go, 60e3); D.addEventListener('visibilitychange', go); root.addEventListener('pagehide', suspendRisk); root.addEventListener('pageshow', go); root.addEventListener('hashchange', () => setTimeout(go, 200)); };
  const gate = root.msBootGate; if (gate && typeof gate.then === 'function') gate.then(start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
