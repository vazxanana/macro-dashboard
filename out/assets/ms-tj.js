// The member's own desk corner (6 Dec 2026, owner: "in home page i want him to have a brief of the macro news, what to expect this
// week, then make an journal to journal his trades, they can connect they ctraders accounts, top corner will show the balance of 1
// or 2 plus trading accounts they share and floating"). Three parts, all display and notes only (nothing here places, sizes or
// closes a trade, and no council member reads any of it):
//   1. Account chips (top-right corner of Home): each cTrader account the member shared with the view-only link (api/ctrader-link.js `balances`), its balance
//      and floating result, refreshed every minute while the page is in view. Two show; the rest are behind "+N". No link (or an
//      expired confirmation) shows one "Connect cTrader" chip that opens the Profile, where the link is made.
//   2. Home's week brief: what the Macro desk already wrote (macro/week-ahead.json, macro/forecast.json through /cdata): the regime,
//      the week day by day with its top releases (London time), what traders price, and the latest headlines.
//   3. The Journal view (#journal): the closed trades of the linked accounts (the last 90 days the broker keeps), and trades added
//      by hand, each with the member's notes (setup, plan followed, mood, rating, tags, notes, lesson), saved privately per account
//      (api/trade-journal.js). Statistics: win rate, net, average win / loss, profit factor, by setup, by market, by plan followed.
// The pure parts (groupDeals, merge, stats, pickHeadlines) are exported for tests/ms-tj.test.mjs; the page parts run only in a browser.
(function (root) {
  'use strict';
  const MOODS = ['calm', 'confident', 'patient', 'unsure', 'fearful', 'greedy', 'rushed', 'revenge', 'bored', 'tired'];
  const PLAN = ['yes', 'partly', 'no'];
  const r2 = (v) => Math.round(v * 100) / 100;

  // A position closed in parts is several closing deals at the broker: one journal trade per position (summed lots and result,
  // the exit the lot-weighted average, the time of the last part). acc: { id, login, live, currency }.
  function groupDeals(history, acc) {
    const by = new Map();
    for (const d of history || []) {
      if (!d || d.positionId == null) continue;
      const k = String(d.positionId), g = by.get(k);
      const lots = +d.lots || 0, ex = +d.exit || 0;
      if (!g) by.set(k, { src: 'ct', key: String(acc.id) + ':' + k, symbol: String(d.symbol || ''), side: d.side, lots, entry: d.entry ?? null, exitW: ex * lots, exitL: ex ? lots : 0, exitLast: d.exit ?? null,
        net: d.net == null ? null : +d.net, gross: +d.gross || 0, costs: (+d.swap || 0) + (+d.commission || 0), closedAt: d.closedAt, parts: 1,
        ccy: (acc.currency && /^[A-Z]{3}$/.test(acc.currency)) ? acc.currency : null, account: acc.login != null ? String(acc.login) : null, live: !!acc.live });
      else {
        g.lots = r2(g.lots + lots); if (ex && lots) { g.exitW += ex * lots; g.exitL += lots; }
        g.net = g.net == null || d.net == null ? (g.net ?? (d.net == null ? null : +d.net)) : r2(g.net + +d.net);
        g.gross = r2(g.gross + (+d.gross || 0)); g.costs = r2(g.costs + (+d.swap || 0) + (+d.commission || 0)); g.parts++;
        if (d.closedAt > g.closedAt) { g.closedAt = d.closedAt; g.exitLast = d.exit ?? g.exitLast; }
        if (g.entry == null && d.entry != null) g.entry = d.entry;
      }
    }
    return [...by.values()].map((g) => { const { exitW, exitL, exitLast, ...t } = g; t.exit = exitL ? +(exitW / exitL).toPrecision(10) : exitLast; t.lots = t.lots ? r2(t.lots) : null; return t; })
      .sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1));
  }

  // The list the Journal shows: the saved entries, and the broker's trades not journaled yet (pending: true). A saved cTrader entry
  // keeps the member's notes and takes the broker's fresher facts when the trade is still in the broker's window.
  function merge(entries, trades) {
    const out = [], seen = new Map();
    for (const e of entries || []) { const x = { ...e }; out.push(x); if (x.key) seen.set(x.key, x); }
    for (const t of trades || []) {
      const s = seen.get(t.key);
      // a trade closed in parts whose first parts are past the broker's 90 days comes back smaller: the saved facts are the whole trade (23 Dec 2026)
      if (s && t.lots != null && +s.lots > +t.lots + 1e-9) continue;
      if (s) { for (const f of ['symbol', 'side', 'lots', 'entry', 'exit', 'net', 'ccy', 'closedAt', 'account', 'live']) if (t[f] != null) s[f] = t[f]; s.gross = t.gross; s.costs = t.costs; s.parts = t.parts; }
      else out.push({ ...t, pending: true });
    }
    return out.sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1));
  }

  // the result in R from the stop the member wrote down: the move to the exit over the distance to that stop, before costs. No R without
  // a stop on the losing side of the entry
  function rOf(x) {
    const n = (v) => (v == null || v === '' ? NaN : +v), e = n(x && x.entry), q = n(x && x.exit), st = n(x && x.stop), s = x && x.side === 'sell' ? -1 : 1;
    return isFinite(q) && s * (e - st) > 0 ? Math.round(s * (q - e) / (s * (e - st)) * 100) / 100 : null;
  }
  const rTxt = (v) => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(2) + ' R';

  const noted = (x) => !x.pending && !!(x.setup || x.notes || x.lesson || x.rating || x.plan || x.mood || (x.tags && x.tags.length));

  // Win rate, net, averages and profit factor over trades with a result, in ONE currency (the most common one; trades in other
  // currencies are counted apart, never summed with it). Groups: by setup, by market, by plan followed, by mood.
  function stats(rows) {
    const withNet = (rows || []).filter((x) => x && Number.isFinite(+x.net) && x.net !== null);
    const cc = new Map(); for (const x of withNet) { const c = x.ccy || ''; cc.set(c, (cc.get(c) || 0) + 1); }
    const ccy = [...cc.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
    const R = withNet.filter((x) => (x.ccy || '') === ccy);
    const sum = (a) => r2(a.reduce((s, x) => s + +x.net, 0));
    const one = (a) => { const w = a.filter((x) => +x.net > 0), l = a.filter((x) => +x.net < 0), gw = sum(w), gl = sum(l);
      return { n: a.length, wins: w.length, losses: l.length, winRate: w.length + l.length ? w.length / (w.length + l.length) : null, net: sum(a),
        avgWin: w.length ? r2(gw / w.length) : null, avgLoss: l.length ? r2(gl / l.length) : null, pf: gl < 0 ? r2(gw / -gl) : null, exp: a.length ? r2(sum(a) / a.length) : null }; };
    const groupBy = (f) => { const m = new Map(); for (const x of R) { const k = f(x); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
      return [...m.entries()].map(([k, a]) => ({ k, ...one(a) })).sort((a, b) => b.n - a.n || b.net - a.net); };
    const rs = (rows || []).map(rOf).filter((v) => v != null);
    return { ...one(R), rN: rs.length, avgR: rs.length ? r2(rs.reduce((a, v) => a + v, 0) / rs.length) : null, ccy: ccy || null, other: withNet.length - R.length, open: (rows || []).length - withNet.length,
      bySetup: groupBy((x) => (x.setup || '').trim() || null), bySymbol: groupBy((x) => x.symbol || null), byPlan: groupBy((x) => x.plan || null), byMood: groupBy((x) => x.mood || null),
      reviewed: (rows || []).filter(noted).length, toReview: (rows || []).filter((x) => !noted(x)).length };
  }

  // Headlines for the week brief: markets and the economy first (the wire also carries general business stories), newest first,
  // at most two an outlet, http(s) links only.
  const MACRO_RE = /\b(fed|fomc|powell|ecb|lagarde|boj|boe|central bank|rate(s)?|inflation|cpi|pce|ppi|jobs|payroll|unemployment|gdp|recession|econom\w*|treasur\w*|yield(s)?|bond(s)?|dollar|usd|euro|yen|sterling|gold|silver|oil|crude|opec|stock(s)?|equit\w*|nasdaq|s&p|dow|wall street|market(s)?|tariff(s)?|trade war|debt|deficit|china|stimulus)\b/i;
  const ADVICE_RE = /\b(I|I'm|I've|my|me)\b/;   // money-advice letters ("I retired at 45 ...") are not news (23 Dec 2026)
  function pickHeadlines(press, n = 5) {
    const ok = (press || []).filter((p) => p && p.title && !ADVICE_RE.test(p.title) && !/^is it (fair|ok)\b/i.test(p.title) && /^https?:\/\//i.test(String(p.link || '')));
    const rank = ok.map((p, i) => ({ p, i, m: MACRO_RE.test(p.title) ? 0 : 1 })).sort((a, b) => a.m - b.m || (String(b.p.at) > String(a.p.at) ? 1 : String(b.p.at) < String(a.p.at) ? -1 : a.i - b.i));
    const per = new Map(), out = [];
    for (const { p } of rank) { const c = per.get(p.src) || 0; if (c >= 2) continue; per.set(p.src, c + 1); out.push(p); if (out.length >= n) break; }
    return out;
  }

  // what the totals leave out, in words: accounts that did not answer, a history the broker cut short, accounts past the limit
  function coverage(miss, cut, more) {
    const l = (a) => a.join(' and ');
    return [miss.length ? `${l(miss)} could not be read just now, so its newest trades may be missing from the numbers below. Try Refresh in a minute.` : '',
      cut.length ? `${l(cut)} has more trades than cTrader sends at once: the oldest or busiest weeks are not complete.` : '',
      more > 0 ? `${more} more linked account${more === 1 ? ' is' : 's are'} not read here.` : ''].filter(Boolean).join(' ');
  }
  // the day a trade closed, on the reader's own clock: the heading is written in local time, so the grouping is too (it was the UTC day)
  const dayKey = (iso) => { const d = new Date(iso); return isFinite(d) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; };

  const P = { coverage, dayKey, groupDeals, merge, rOf, stats, pickHeadlines, noted, MOODS, PLAN };
  if (typeof module === 'object' && module.exports) module.exports = P;
  root.MS_TJ = P;
  if (typeof document === 'undefined' || !root.document) return;

  // ─────────────────────────────── the page ───────────────────────────────
  const D = document, $ = (id) => D.getElementById(id);
  const onLive = !!$('live-journal');
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };
  const ONLINE = /^https?:$/.test(location.protocol) && !!root.MS_API;
  const user = () => (root.MS_ACCT && root.MS_ACCT.u) || null;
  const signedIn = () => !!user() && D.documentElement.dataset.role !== 'public';
  const sessKey = () => 'ms-ct-sess-' + (user() || 'x');
  const hideKey = 'ms-tj-hide';
  const money = (v, ccy, sign, short) => { if (v == null || !isFinite(v)) return '—'; if (Math.abs(v) < 0.005) v = 0; const dp = short && Math.abs(v) >= 1000 ? 0 : 2; let s;
    try { s = new Intl.NumberFormat('en-GB', ccy ? { style: 'currency', currency: ccy, currencyDisplay: 'narrowSymbol', minimumFractionDigits: dp, maximumFractionDigits: dp } : { minimumFractionDigits: dp, maximumFractionDigits: dp }).format(Math.abs(v)); } catch (e) { s = Math.abs(v).toFixed(dp); }
    return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + s; };
  const tone = (v) => (v > 0 ? 'tj-pos' : v < 0 ? 'tj-neg' : '');
  const decode = (s) => { try { return new DOMParser().parseFromString(String(s), 'text/html').documentElement.textContent || ''; } catch (e) { return String(s); } };
  const ago = (iso) => { const t = Date.parse(iso); if (!isFinite(t)) return ''; const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const londonYmd = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
  const londonHm = (s) => new Date(s * 1000).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
  const shortDay = (ymd) => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  // one style block for the three parts (the Haze look's tokens: assets/soft.css)
  const css = `
.tj-chips { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.tj-chip { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--au-line-strong, var(--line)); background: var(--au-surface, var(--panel)); color: var(--au-ink, var(--ink)); font: 500 12.5px/1 var(--au-font, var(--sans)); text-decoration: none; white-space: nowrap; cursor: pointer; font-variant-numeric: tabular-nums; }
.tj-chip:hover { background: var(--au-surface-2, var(--panel-raised)); } .tj-chip:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 2px; }
.tj-chip .tj-k { font-size: 10.5px; font-weight: 600; letter-spacing: .02em; padding: 3px 7px; border-radius: 999px; background: color-mix(in srgb, var(--au-ink, #888) 8%, transparent); color: var(--au-ink-2, var(--ink-dim)); }
.tj-chip .tj-k.live { background: color-mix(in srgb, var(--au-loss, #e5484d) 14%, transparent); color: var(--au-loss, #e5484d); }
.tj-chip b { font-weight: 600; } .tj-chip .tj-f { font-weight: 500; }
.tj-chip.tj-conn { color: var(--au-ink-2, var(--ink-dim)); } .tj-chip.tj-conn::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--au-accent, var(--accent)); }
.tj-chip[aria-busy="true"] { opacity: .65; }
.tj-live { display: inline-flex; align-items: center; gap: 6px; } .tj-live::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--au-gain, var(--buy)); animation: tj-beat 2s ease-in-out infinite; }
@keyframes tj-beat { 50% { opacity: .35; } } @media (prefers-reduced-motion: reduce) { .tj-live::before { animation: none; } }
.tj-pos { color: var(--au-gain, var(--buy)); } .tj-neg { color: var(--au-loss, var(--sell)); }
.tj-pop { position: fixed; inset: auto; margin: 0; padding: 14px; width: min(360px, calc(100vw - 24px)); border-radius: 18px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-solid, var(--panel)); color: var(--au-ink, var(--ink)); box-shadow: var(--au-shadow, 0 12px 40px rgba(0,0,0,.25)); font: 13px/1.4 var(--au-font, var(--sans)); }
.tj-pop h3 { margin: 0 0 8px; font: 600 14px var(--au-font, var(--sans)); }
.tj-pop ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.tj-pop li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 8px 6px; border-radius: 10px; font-variant-numeric: tabular-nums; }
.tj-pop li:nth-child(odd) { background: color-mix(in srgb, var(--au-ink, #888) 4%, transparent); }
.tj-pop li small { color: var(--au-ink-2, var(--ink-dim)); grid-column: 1 / -1; }
.tj-pop .tj-pf { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; color: var(--au-ink-2, var(--ink-dim)); font-size: 12px; }
.tj-pop .tj-pf a, .tj-pop .tj-pf button { color: inherit; font: inherit; background: none; border: 1px solid var(--au-line-strong, var(--line)); border-radius: 999px; padding: 6px 10px; cursor: pointer; text-decoration: none; }
html.tj-hide .tj-amt { filter: blur(5px); }
#tj-strip { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin: 4px 4px 10px; min-width: 0; max-width: 100%; box-sizing: border-box; grid-column: 1 / -1; }
#tj-strip[hidden] { display: none; }
#tj-strip .tj-chip { min-height: 40px; padding: 0 14px; font-size: 13px; }
@media (max-width: 640px) { #tj-strip { flex-wrap: nowrap; justify-content: flex-start; overflow-x: auto; scrollbar-width: none; margin: 2px 0 12px; padding: 2px; } #tj-strip .tj-chip { flex: none; } }

#hs-wk { margin: 0 0 28px; padding: 22px 24px 18px; border-radius: 28px; background: var(--au-surface, var(--panel)); border: 1px solid var(--hz-edge, var(--line)); box-shadow: var(--au-shadow, none); }
#hs-wk[hidden] { display: none; }
#hs-wk { min-width: 0; max-width: 100%; box-sizing: border-box; grid-column: 1 / -1; } #hs-wk .wk-days, #hs-wk .wk-cols { min-width: 0; }
#hs-wk .wk-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; }
#hs-wk h2 { margin: 0; font: 500 24px/1.1 var(--au-font, var(--sans)); letter-spacing: -.02em; color: var(--au-ink, var(--ink)); }
#hs-wk h2 i { margin-left: 4px; font: 300 italic 13px var(--au-font, var(--sans)); letter-spacing: 0; color: var(--au-ink-2, var(--ink-dim)); }
#hs-wk .wk-go { margin-left: auto; font: 500 13.5px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); text-decoration: none; border: 1px solid var(--au-line-strong, var(--line)); border-radius: 999px; padding: 9px 14px; }
#hs-wk .wk-go:hover { background: var(--au-surface-2, var(--panel-raised)); }
#hs-wk .wk-lead { margin: 10px 0 0; max-width: 78ch; color: var(--au-ink-2, var(--ink-dim)); font-size: 14.5px; line-height: 1.5; text-wrap: pretty; }
#hs-wk .wk-lead b { color: var(--au-ink, var(--ink)); font-weight: 500; }
#hs-wk .wk-days { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 10px; margin: 18px 0 4px; list-style: none; padding: 0; }
#hs-wk .wk-d { min-width: 0; padding: 12px 12px 10px; border-radius: 18px; background: color-mix(in srgb, var(--au-ink, #888) 4%, transparent); border: 1px solid transparent; }
#hs-wk .wk-d.now { border-color: var(--au-accent, var(--accent)); background: color-mix(in srgb, var(--au-accent, #5b8cff) 8%, transparent); }
#hs-wk .wk-d.past { opacity: .55; }
html[data-deny~="macro"] #hs-wk .wk-go { display: none; }
#hs-wk .wk-dh { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 6px; font: 600 13.5px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); }
#hs-wk .wk-dh small, #hs-wk .wk-dh em { white-space: nowrap; }
#hs-wk .wk-dh small { font-weight: 400; color: var(--au-ink-2, var(--ink-dim)); }
#hs-wk .wk-dh em { margin-left: auto; font: 600 10.5px var(--au-font, var(--sans)); font-style: normal; padding: 3px 7px; border-radius: 999px; background: color-mix(in srgb, var(--au-loss, #e5484d) 14%, transparent); color: var(--au-loss, #e5484d); }
#hs-wk .wk-r { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; font-size: 12.5px; line-height: 1.35; color: var(--au-ink, var(--ink)); }
#hs-wk .wk-r li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; }
#hs-wk .wk-r time { color: var(--au-ink-2, var(--ink-dim)); font-variant-numeric: tabular-nums; }
#hs-wk .wk-r .us { font-weight: 600; }
#hs-wk .wk-r .none, #hs-wk .wk-more { color: var(--au-ink-2, var(--ink-dim)); }
#hs-wk .wk-note { margin: 8px 0 0; font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); line-height: 1.4; }
#hs-wk .wk-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 22px; margin-top: 16px; }
#hs-wk h3 { margin: 0 0 8px; font: 600 13.5px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); }
#hs-wk .wk-x { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: 13.5px; line-height: 1.45; color: var(--au-ink, var(--ink)); }
#hs-wk .wk-x li { text-wrap: pretty; }
#hs-wk .wk-x a { color: inherit; text-decoration: none; } #hs-wk .wk-x a:hover { text-decoration: underline; }
#hs-wk .wk-x small { display: block; color: var(--au-ink-2, var(--ink-dim)); font-size: 12px; margin-top: 1px; }
#hs-wk .wk-foot { margin: 14px 0 0; font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); }
@media (max-width: 1000px) { #hs-wk .wk-days { grid-auto-flow: row; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); } #hs-wk .wk-cols { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) { #hs-wk { padding: 18px 16px 14px; border-radius: 22px; margin: 0 0 20px; } #hs-wk .wk-go { margin-left: 0; }
  #hs-wk .wk-days { display: flex; gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; margin-inline: -16px; padding: 0 16px 4px; scroll-padding-inline: 16px; }
  #hs-wk .wk-d { flex: 0 0 76%; scroll-snap-align: start; } #hs-wk .wk-x.wk-e li:nth-child(n+3), #hs-wk .wk-x.wk-n li:nth-child(n+5) { display: none; } }

#v-journal { padding: 8px 0 40px; }
.tj-head { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 18px; margin: 10px 4px 18px; }
.tj-head h1 { margin: 0; font: 500 clamp(32px, 3.6vw, 48px)/1.05 var(--au-font, var(--sans)); letter-spacing: -.03em; color: var(--au-ink, var(--ink)); }
.tj-head p { margin: 6px 0 0; max-width: 62ch; color: var(--au-ink-2, var(--ink-dim)); font-size: 14.5px; line-height: 1.5; }
.tj-act { margin-left: auto; display: flex; flex-wrap: wrap; gap: 8px; }
.tj-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--au-line-strong, var(--line)); background: var(--au-surface, var(--panel)); color: var(--au-ink, var(--ink)); font: 500 13.5px var(--au-font, var(--sans)); cursor: pointer; text-decoration: none; }
.tj-btn:hover { background: var(--au-surface-2, var(--panel-raised)); }
.tj-btn.pri { background: var(--hz-on, var(--accent)); color: var(--hz-on-ink, #fff); border-color: transparent; box-shadow: var(--hz-on-shadow, none); }
.tj-btn:disabled { opacity: .55; cursor: progress; } .tj-btn:focus-visible, .tj-in:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 2px; }
.tj-btn.danger { color: var(--au-loss, var(--sell)); }
.tj-cn { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 16px 28px; align-items: end; margin: 0 0 18px; padding: 20px 22px; border-radius: 20px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); }
.tj-cn h2 { margin: 0 0 6px; font: 600 17px/1.3 var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); }
.tj-cn p { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--au-ink-2, var(--ink-dim)); max-width: 60ch; }
.tj-cn form { display: grid; gap: 10px; } .tj-cn label { display: grid; gap: 5px; font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-cn input { min-height: 42px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--au-line-strong, var(--line)); background: var(--au-solid, var(--panel)); color: var(--au-ink, var(--ink)); font: 15px var(--au-font, var(--sans)); }
.tj-cn input:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 1px; }
.tj-cn .tj-cn-m { min-height: 1em; font-size: 12.5px; } .tj-cn .tj-cn-m.err { color: var(--au-loss, var(--sell)); }
.tj-cn .tj-cn-s { grid-column: 1 / -1; font-size: 12px; color: var(--au-ink-3, var(--ink-faint)); }
@media (max-width: 760px) { .tj-cn { grid-template-columns: minmax(0, 1fr); padding: 18px 16px; } }
.tj-msg { margin: 0 4px 12px; font-size: 13px; color: var(--au-ink-2, var(--ink-dim)); min-height: 1em; } .tj-msg.err { color: var(--au-loss, var(--sell)); }
.tj-accs { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 4px 16px; }
.tj-acc { display: grid; gap: 3px; padding: 10px 14px; min-width: 170px; border-radius: 16px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); font-variant-numeric: tabular-nums; }
.tj-acc span { font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); } .tj-acc b { font: 500 18px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); } .tj-acc i { font-style: normal; font-size: 12.5px; }
.tj-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 0 0 18px; border-radius: 20px; overflow: hidden; border: 1px solid var(--hz-edge, var(--line)); background: var(--hz-edge, var(--line)); }
@media (min-width: 640px) { .tj-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); } } @media (min-width: 1240px) { .tj-stats { grid-template-columns: repeat(8, minmax(0, 1fr)); } #tj-stats.tj-stats b { font-size: 18.5px; } }
.tj-stats > div { padding: 14px 16px; display: grid; align-content: start; gap: 4px; background: var(--au-surface, var(--panel)); }
.tj-stats span { font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); } .tj-stats b { font: 500 22px/1.1 var(--au-font, var(--sans)); letter-spacing: -.01em; font-variant-numeric: tabular-nums; color: var(--au-ink, var(--ink)); } .tj-stats small { font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-stats > .tj-out { grid-column: 1 / -1; margin: 0; padding: 10px 16px; background: var(--au-surface, var(--panel)); font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 4px 12px; }
.tj-seg { display: inline-flex; padding: 3px; border-radius: 999px; border: 1px solid var(--hz-edge, var(--line)); background: color-mix(in srgb, var(--au-ink, #888) 5%, transparent); }
.tj-seg button { border: 0; background: none; color: var(--au-ink-2, var(--ink-dim)); font: 500 13px var(--au-font, var(--sans)); min-height: 36px; padding: 0 13px; border-radius: 999px; cursor: pointer; }
.tj-seg button[aria-pressed="true"] { background: var(--hz-on, var(--accent)); color: var(--hz-on-ink, #fff); }
.tj-in { min-height: 38px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--au-line-strong, var(--line)); background: var(--au-surface, var(--panel-raised)); color: var(--au-ink, var(--ink)); font: 14px var(--au-font, var(--sans)); min-width: 0; }
textarea.tj-in { padding: 10px 12px; min-height: 110px; resize: vertical; line-height: 1.5; }
.tj-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.tj-day { margin: 14px 4px 2px; font: 600 12.5px var(--au-font, var(--sans)); color: var(--au-ink-2, var(--ink-dim)); display: flex; gap: 10px; }
.tj-day b { margin-left: auto; font-weight: 500; font-variant-numeric: tabular-nums; }
.tj-row { display: grid; grid-template-columns: 54px minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1.4fr) auto; align-items: center; gap: 12px; width: 100%; text-align: left; padding: 12px 16px; border-radius: 18px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); color: var(--au-ink, var(--ink)); font: 13.5px/1.35 var(--au-font, var(--sans)); cursor: pointer; font-variant-numeric: tabular-nums; }
.tj-row:hover { border-color: var(--au-line-strong, var(--line)); } .tj-row:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 2px; }
.tj-row.pend { background: color-mix(in srgb, var(--au-accent, #5b8cff) 5%, var(--au-surface, var(--panel))); border-style: dashed; }
.tj-row time { color: var(--au-ink-2, var(--ink-dim)); font-size: 12.5px; }
.tj-sym b { display: block; font-weight: 600; } .tj-sym small, .tj-px small, .tj-note small { color: var(--au-ink-2, var(--ink-dim)); font-size: 12px; }
.tj-side { display: inline-block; margin-right: 6px; font: 600 10.5px var(--au-font, var(--sans)); padding: 3px 7px; border-radius: 999px; }
.tj-side.buy { color: var(--au-gain, var(--buy)); background: color-mix(in srgb, var(--au-gain, #2fbf8f) 13%, transparent); } .tj-side.sell { color: var(--au-loss, var(--sell)); background: color-mix(in srgb, var(--au-loss, #e5484d) 13%, transparent); }
.tj-note { min-width: 0; } .tj-note span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tj-net { font: 500 16px var(--au-font, var(--sans)); text-align: right; white-space: nowrap; }
.tj-stars { display: block; white-space: nowrap; color: var(--au-accent, #e0a526); letter-spacing: 1px; font-size: 12px; } .tj-note .tj-stars span { display: inline; }
.tj-todo { font: 600 11px var(--au-font, var(--sans)); color: var(--au-accent, var(--accent)); }
.tj-empty { padding: 26px 20px; border-radius: 20px; border: 1px dashed var(--au-line-strong, var(--line)); color: var(--au-ink-2, var(--ink-dim)); text-align: center; line-height: 1.55; }
.tj-empty b { color: var(--au-ink, var(--ink)); font-weight: 500; }
.tj-brk { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; margin: 26px 0 0; }
.tj-brk section { padding: 16px; border-radius: 20px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); min-width: 0; }
.tj-brk h2 { margin: 0 0 10px; font: 600 14px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); }
.tj-brk table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.tj-brk th { text-align: left; font-weight: 500; font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); padding: 0 6px 6px 0; }
.tj-brk td { padding: 6px 6px 6px 0; border-top: 1px solid var(--hz-edge, var(--line)); } .tj-brk .n { text-align: right; }
.tj-brk td:first-child { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tj-dlg { width: min(640px, calc(100vw - 16px)); max-height: min(92vh, 980px); padding: 0; border-radius: 24px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-solid, var(--panel)); color: var(--au-ink, var(--ink)); box-shadow: var(--au-shadow, 0 20px 60px rgba(0,0,0,.35)); }
.tj-dlg::backdrop { background: rgba(10, 12, 16, .45); }
.tj-dlg form { display: grid; gap: 14px; padding: 20px 22px 18px; }
.tj-dlg .tj-dh { display: flex; align-items: flex-start; gap: 12px; } .tj-dlg h2 { margin: 0; font: 500 22px/1.15 var(--au-font, var(--sans)); letter-spacing: -.01em; }
.tj-dlg .tj-dh p { margin: 4px 0 0; color: var(--au-ink-2, var(--ink-dim)); font-size: 13px; font-variant-numeric: tabular-nums; }
.tj-dlg .tj-x { margin-left: auto; width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--au-line-strong, var(--line)); background: none; color: inherit; font-size: 20px; cursor: pointer; flex: none; }
.tj-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
.tj-f { display: grid; gap: 6px; font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); min-width: 0; } .tj-f > span { font-weight: 500; }
fieldset.tj-f { border: 0; margin: 0; padding: 0; } fieldset.tj-f legend { padding: 0; margin-bottom: 6px; font-weight: 500; }
.tj-pick { display: flex; flex-wrap: wrap; gap: 6px; }
.tj-pick label { position: relative; }
.tj-pick input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.tj-pick span { display: inline-flex; align-items: center; min-height: 34px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--au-line-strong, var(--line)); color: var(--au-ink, var(--ink)); font: 500 13px var(--au-font, var(--sans)); text-transform: capitalize; }
.tj-pick input:checked + span { background: var(--hz-on, var(--accent)); color: var(--hz-on-ink, #fff); border-color: transparent; }
.tj-pick input:focus-visible + span { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 2px; }
.tj-rate span { min-width: 38px; justify-content: center; text-transform: none; }
.tj-foot { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .tj-foot .sp { flex: 1; }
.tj-ferr { color: var(--au-loss, var(--sell)); font-size: 13px; min-height: 1em; margin: 0; }
@media (max-width: 640px) { .tj-accs { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: 0; padding: 2px 4px; } .tj-acc { flex: none; } }
@media (max-width: 760px) { .tj-row { grid-template-columns: 46px minmax(0, 1fr) auto; } .tj-px, .tj-note { display: none; } .tj-act { margin-left: 0; width: 100%; } .tj-act .tj-btn { flex: 1; } .tj-head { margin-top: 4px; } }
@media (max-width: 760px) {
  #live-journal .tj-net { grid-column:3; grid-row:1; }
  #live-journal .tj-note { display:block; grid-column:2/-1; grid-row:2; }
  #live-journal .tj-note small { overflow-wrap:anywhere; }
}
@media (prefers-reduced-motion: no-preference) { .tj-dlg[open] { animation: tj-in .22s cubic-bezier(.22, 1, .36, 1); } @keyframes tj-in { from { opacity: 0; transform: translateY(10px) scale(.985); } } }
`;
  const st = D.createElement('style'); st.id = 'ms-tj-css'; st.textContent = css; D.head.appendChild(st);
  if (ls(hideKey) === '1') D.documentElement.classList.add('tj-hide');

  // ───────── the cTrader link (view only): one call, the member's own 30-day session ─────────
  async function ct(body) {
    const r = await fetch('/api/ctrader-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, session: ls(sessKey()) }), cache: 'no-store', credentials: 'same-origin' });
    const j = await r.json().catch(() => ({})); if (r.status === 401) ls(sessKey(), null);
    if (!r.ok) { const e = new Error(j.error || 'Error ' + r.status); e.status = r.status; throw e; } return j;
  }
  const BAL = { data: null, at: 0, busy: false, timer: 0, err: null, sig: '' };
  // the figures shown are old: the last reads failed. '' while they are fresh, else the time they are from (23 Dec 2026)
  const oldAt = () => (BAL.err && BAL.at && !LIVE.on && Date.now() - BAL.at > 150e3 ? new Date(BAL.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
  const accLabel = (a) => (a.live ? 'Live' : 'Demo') + (a.login ? ' ·' + String(a.login).slice(-4) : '');

  // Live amounts (6 Dec 2026, owner: "the pnl i dont want static i want actual pnl moving smoothly"): every balance, floating and
  // equity figure on the chips, the account list and the Journal's account cards is drawn from NUM and glides to each new value
  // the stream sends (an exponential ease, about a fifth of a second; at once with reduced motion). Text changes only.
  const NUM = new Map();   // '<account id>|b' (balance) / '|f' (floating) / '|e' (equity) → { v: shown, t: target }
  const RM = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const valOf = (a, f) => (f === 'b' ? a.balance : f === 'f' ? a.floating : a.equity);
  function amt(a, f, sign, short, cls) {
    const k = a.id + '|' + f, t = valOf(a, f); let n = NUM.get(k);
    if (!n || n.v == null || t == null) { n = { v: t, t }; NUM.set(k, n); } else n.t = t;
    return `<span class="tj-amt${f === 'f' ? ' ' + tone(n.v) : ''}${cls ? ' ' + cls : ''}" data-tj-n="${esc(k)}" data-tj-c="${esc(a.currency || '')}" data-tj-fmt="${sign ? 's' : ''}${short ? 'h' : ''}">${money(n.v, a.currency, sign, short)}</span>`;
  }
  let raf = 0, lastT = 0;
  function glide(now) {
    raf = 0; const dt = lastT ? Math.min(100, now - lastT) : 16; lastT = now;
    const k = 1 - Math.exp(-dt / 140); let moving = false;
    for (const n of NUM.values()) { if (n.t == null || n.v == null || RM.matches || Math.abs(n.t - n.v) < 0.004) { n.v = n.t; continue; } n.v += (n.t - n.v) * k; moving = true; }
    for (const el of D.querySelectorAll('[data-tj-n]')) {
      const n = NUM.get(el.dataset.tjN); if (!n) continue; const f = el.dataset.tjFmt || '';
      const txt = money(n.v, el.dataset.tjC || null, f.includes('s'), f.includes('h')); if (el.textContent !== txt) el.textContent = txt;
      if (el.dataset.tjN.endsWith('|f')) { el.classList.toggle('tj-pos', n.v >= 0.005); el.classList.toggle('tj-neg', n.v <= -0.005); }
    }
    if (moving) raf = requestAnimationFrame(glide); else lastT = 0;
  }
  const kick = () => { if (!raf && root.requestAnimationFrame) { lastT = 0; raf = requestAnimationFrame(glide); } };
  const popOpen = () => { const p = $('tj-pop'); try { return !!p && p.matches(':popover-open'); } catch (e) { return false; } };
  // a new answer (the stream's or the poll's): a change of accounts or open trades redraws, a change of amounts only glides
  function applyBal(d) {
    BAL.data = d; BAL.at = Date.now(); BAL.err = null;
    const sig = JSON.stringify([d.linked, d.more, (d.accounts || []).map((a) => [a.id, a.error || '', a.currency, a.open, a.live, a.login, a.broker])]);
    if (sig !== BAL.sig) { BAL.sig = sig; drawChips(); if (popOpen()) drawPop(); if (J.shown) drawAccs(); }
    else for (const a of d.accounts || []) for (const f of ['b', 'f', 'e']) { const n = NUM.get(a.id + '|' + f); if (n) { n.t = valOf(a, f); if (n.v == null) n.v = n.t; } }
    kick();
  }

  // 1 ── the account chips, in Home's top-right corner (the header has no room beside the Desk's menu at any width)
  function popBox() {
    if ($('tj-pop')) return;
    const pop = D.createElement('div'); pop.id = 'tj-pop'; pop.className = 'tj-pop'; pop.setAttribute('popover', ''); pop.setAttribute('aria-label', 'Your cTrader accounts'); D.body.appendChild(pop);
    pop.addEventListener('click', (ev) => { const h = ev.target.closest('[data-tj-hide]'); if (h) { const on = !D.documentElement.classList.contains('tj-hide'); D.documentElement.classList.toggle('tj-hide', on); ls(hideKey, on ? '1' : null); h.textContent = on ? 'Show amounts' : 'Hide amounts'; }
      const r = ev.target.closest('[data-tj-ref]'); if (r) { loadBalances(true); } });
  }
  function showPop(anchor) {
    const pop = $('tj-pop'); if (!pop) return; drawPop();
    try { if (pop.matches(':popover-open')) { pop.hidePopover(); return; } pop.showPopover(); } catch (e) { return; }
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.top = Math.round(r.bottom + 8) + 'px'; pop.style.left = Math.round(Math.max(12, Math.min(innerWidth - w - 12, r.right - w))) + 'px';
  }
  function drawPop() {
    const pop = $('tj-pop'), d = BAL.data; if (!pop) return;
    const list = d && d.accounts ? d.accounts : [];
    pop.innerHTML = `<h3>Your cTrader accounts</h3>${list.length ? `<ul>${list.map((a) => a.error ? `<li><span>${esc(accLabel(a))}${a.broker ? ' · ' + esc(a.broker) : ''}</span><span>—</span><small>Could not be read just now.</small></li>`
      : `<li><span>${esc(accLabel(a))}${a.broker ? ' · ' + esc(a.broker) : ''}</span><b>${amt(a, 'b')}</b><small>Floating ${amt(a, 'f', true)} · equity ${amt(a, 'e')} · ${a.open || 0} open</small></li>`).join('')}</ul>` : '<p>No account shared yet.</p>'}
      ${d && d.more ? `<p class="wk-note">${d.more} more account${d.more === 1 ? '' : 's'} not shown.</p>` : ''}
      <div class="tj-pf">${LIVE.on ? '<span class="tj-live">Live prices · view only</span>' : `<span>View only${BAL.at ? ' · ' + new Date(BAL.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</span>`}<button type="button" data-tj-ref>Refresh</button><button type="button" data-tj-hide>${D.documentElement.classList.contains('tj-hide') ? 'Show amounts' : 'Hide amounts'}</button><a href="#journal">Journal</a><a href="#profile">Manage</a></div>`;
  }
  function stripBox() {
    let box = $('tj-strip'); if (box) return box;
    const home = $('hs-home'); if (!home) return null;
    box = D.createElement('div'); box.id = 'tj-strip'; box.className = 'tj-chips adm'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Your cTrader accounts');
    place(box, null);
    box.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tj-pop]'); if (!b) return; ev.preventDefault(); showPop(b); });
    return box;
  }
  function drawChips() { popBox(); const b = stripBox(); if (b) drawChipsIn(b); }
  function drawChipsIn(box) {
    if (!signedIn() || !ONLINE) { box.hidden = true; return; }
    box.hidden = false;
    const d = BAL.data;
    if (!ls(sessKey()) || (d && d.linked === false)) { box.innerHTML = `<a class="tj-chip tj-conn" href="#journal" title="Link your own cTrader account (view only) in your Journal to see its balance and floating result here and to journal its trades">Connect cTrader</a>`; return; }
    if (!d) { box.innerHTML = BAL.err ? `<a class="tj-chip" href="#journal" title="cTrader does not answer just now. It is asked again every minute.">cTrader not answering</a>` : `<span class="tj-chip" aria-busy="true">Accounts…</span>`; return; }
    const old = oldAt();
    const list = (d.accounts || []).filter((a) => !a.error), more = (d.accounts || []).length - Math.min(2, list.length) + (d.more || 0);
    if (!list.length) { box.innerHTML = `<button type="button" class="tj-chip" data-tj-pop>${d.accounts && d.accounts.length ? 'Accounts unavailable' : 'No account shared'}</button>`; return; }
    box.innerHTML = list.slice(0, 2).map((a) => `<button type="button" class="tj-chip tj-a" data-tj-pop title="${esc(accLabel(a))}: balance and floating result, ${a.open || 0} open trade${a.open === 1 ? '' : 's'}. View only.${old ? ' cTrader does not answer: these are the figures of ' + old + '.' : ''}"><span class="tj-k${a.live ? ' live' : ''}">${esc(accLabel(a))}</span><b>${amt(a, 'b', false, true)}</b>${old ? `<span class="tj-f">at ${old}</span>` : a.open ? amt(a, 'f', true, true, 'tj-f') : '<span class="tj-f">flat</span>'}</button>`).join('')
      + (more > 0 ? `<button type="button" class="tj-chip" data-tj-pop aria-label="${more} more account${more === 1 ? '' : 's'}">+${more}</button>` : '');
  }
  async function loadBalances(force) {
    if (!signedIn() || !ONLINE || !ls(sessKey()) || BAL.busy) { drawChips(); return BAL.data; }
    if (!force && BAL.data && Date.now() - BAL.at < 50e3) return BAL.data;
    BAL.busy = true;
    let d = null;
    try { d = await ct({ action: 'balances' }); }
    catch (e) { BAL.err = e; if (e.status === 401) BAL.data = null; BAL.sig = ''; drawChips(); if (J.shown) drawAccs(); }   // the next good answer draws them again
    finally { BAL.busy = false; }
    if (d) applyBal(d);
    return BAL.data;
  }
  // the 60-second read stands in while the live stream is not running (not linked, a failed stream, an older server)
  function tick() { clearTimeout(BAL.timer); if (D.visibilityState === 'visible' && !LIVE.on) loadBalances(false); liveCheck(); BAL.timer = setTimeout(tick, 60e3); }
  D.addEventListener('visibilitychange', () => { if (D.visibilityState === 'visible' && Date.now() - BAL.at > 55e3) tick(); else liveCheck(); });
  // the Profile's link flow stores the session: pick it up when the member comes back to this tab
  root.addEventListener('storage', (e) => { if (e.key === sessKey()) { BAL.data = null; BAL.sig = ''; liveClose(); tick(); } });
  root.addEventListener('hashchange', () => setTimeout(liveCheck, 60));

  // The live stream (api/ctrader-link.js `live`, server-sent events over a POST): open while Home's strip or the Journal is on a
  // visible screen, closed otherwise. The server ends each stream after about four and a half minutes; the next opens at once.
  // A stream that gives nothing is tried again later and later (3 s to a minute); the 60-second read covers the gap.
  const LIVE = { ctl: null, on: false, fails: 0, retry: 0 };
  const onScreen = (id) => { const e = $(id); return !!e && !e.hidden && e.getClientRects().length > 0; };
  const wantLive = () => signedIn() && ONLINE && !!ls(sessKey()) && !!root.ReadableStream && D.visibilityState === 'visible'
    && !(BAL.data && BAL.data.linked === false) && (onScreen('tj-strip') || (J.shown && onScreen('v-journal')));
  function liveCheck() { if (wantLive()) { if (!LIVE.ctl && !LIVE.retry) liveOpen(); } else liveClose(); }
  function liveClose() { clearTimeout(LIVE.retry); LIVE.retry = 0; const c = LIVE.ctl; LIVE.ctl = null; LIVE.on = false; if (c) try { c.abort(); } catch (e) {} }
  async function liveOpen() {
    const ctl = new AbortController(); LIVE.ctl = ctl; let got = false;
    try {
      const r = await fetch('/api/ctrader-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'live', session: ls(sessKey()) }), cache: 'no-store', credentials: 'same-origin', signal: ctl.signal });
      if (r.status === 401) { ls(sessKey(), null); BAL.data = null; BAL.sig = ''; drawChips(); }
      else if (!r.ok || !/event-stream/.test(r.headers.get('content-type') || '') || !r.body) { const j = r.ok ? await r.json().catch(() => null) : null; if (j) applyBal(j); }
      else {
        const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
        for (;;) {
          const { value, done } = await rd.read(); if (done) break;
          buf += dec.decode(value, { stream: true }).replace(/\r/g, '');
          for (let i = buf.indexOf('\n\n'); i >= 0; i = buf.indexOf('\n\n')) {
            const blk = buf.slice(0, i); buf = buf.slice(i + 2); let ev = 'message', data = '';
            for (const l of blk.split('\n')) { if (l.startsWith('event:')) ev = l.slice(6).trim(); else if (l.startsWith('data:')) data += l.slice(5).trim(); }
            if (ev !== 'message' || !data) continue;
            let o = null; try { o = JSON.parse(data); } catch (e) {}
            if (o && o.accounts) { if (!LIVE.on) { LIVE.on = true; if (popOpen()) drawPop(); } got = true; LIVE.fails = 0; applyBal(o); }
          }
        }
      }
    } catch (e) { /* closed on purpose, or the network dropped */ }
    if (LIVE.ctl !== ctl) return;
    LIVE.ctl = null; LIVE.on = false; if (popOpen()) drawPop();
    if (!got) LIVE.fails++;
    LIVE.retry = setTimeout(() => { LIVE.retry = 0; liveCheck(); }, got ? 300 : Math.min(60e3, 3e3 * 2 ** Math.min(LIVE.fails - 1, 5)));
  }

  // Home is two layouts: from 641 px #hs-home (the hero), on a phone #hs-more-b (#ps-home in the simple view). The strip and the
  // brief move between them with the screen width: on a wide screen the strip opens #hs-home and the brief follows the hero; on a
  // phone the strip opens Home and the brief follows the phone's answer.
  const PHONE = root.matchMedia ? root.matchMedia('(max-width: 640px)') : { matches: false };
  function place(strip, brief) {
    const v = $('v-home'), home = $('hs-home'), hero = home && home.querySelector('.hz-hero'), ps = $('ps-home'); if (!v || !home) return;
    if (strip) { if (PHONE.matches) v.insertBefore(strip, v.firstElementChild); else home.insertBefore(strip, home.firstElementChild); }
    if (brief) { if (PHONE.matches && ps) ps.after(brief); else if (hero) hero.after(brief); }
  }
  if (PHONE.addEventListener) PHONE.addEventListener('change', () => place($('tj-strip'), $('hs-wk')));

  // 2 ── Home's week brief
  async function weekBrief() {
    const home = $('hs-home'), hero = home && home.querySelector('.hz-hero'); if (!home || !hero || !root.msData || !signedIn()) return;
    let box = $('hs-wk'); if (!box) { box = D.createElement('section'); box.id = 'hs-wk'; box.className = 'adm'; box.setAttribute('aria-labelledby', 'hs-wk-t'); box.hidden = true; place($('tj-strip'), box); }
    const [wa, fc] = await Promise.all([root.msData.json('macro/week-ahead.json').catch(() => null), root.msData.json('macro/forecast.json').catch(() => null)]);
    if (!wa || !Array.isArray(wa.days)) { if (!box._h) box.hidden = true; return; }
    const today = londonYmd(new Date()), over = !!wa.to && wa.to < today && new Date().getDay() % 6 !== 0, F = (wa.frame && wa.frame.lines) || [];
    const first = (s) => { const t = String(s || ''), i = t.search(/\.\s/); return i < 0 ? t : t.slice(0, i + 1); };
    const regime = F.find((l) => /^Regime:/.test(l)), score = F.find((l) => /Gold Macro Score/.test(l)), gold = F.find((l) => /^Gold near/.test(l));
    const rg = (wa.days.find((d) => d.range && +d.range.normalPct > 0) || {}).range;
    const scoreWords = (s) => s.replace(/AUCTION \(no macro edge\)|AUCTION/, 'no lean either way').replace(/([\s(:])-(?=\.?\d)/g, '$1\u2212');   // the page's words for the score's label (23 Dec 2026)
    const words = (h) => h.replace(/\b(20\d\d-\d\d-\d\d)\b/g, (d) => shortDay(d));   // "2026-12-22 close" reads "22 Dec close"
    const lead = words([regime && `<b>${esc(first(regime).replace(/^Regime:\s*/, '').replace(/\.$/, ''))}.</b>`, score && esc(scoreWords(first(score))), gold && esc(first(gold)),
      rg && `A typical gold day moves about ±${esc((+rg.normalPct).toFixed(1))}%${+rg.normalUsd > 0 ? ' (±\u2060$' + Math.round(+rg.normalUsd) + ')' : ''}, close to close: a size for planning, not a direction.`].filter(Boolean).join(' '));
    const days = wa.days.map((d) => {
      const rel = (d.releases || []).filter((r) => r.impact === 'high').sort((a, b) => (a.country === 'USD' ? 0 : 1) - (b.country === 'USD' ? 0 : 1) || a.t - b.t);
      const shown = rel.slice(0, 3).sort((a, b) => a.t - b.t), extra = rel.length - shown.length;
      const cls = d.day === today ? 'now' : d.day < today ? 'past' : '';
      const mk = d.market && d.market.kind ? `<em title="${esc(d.market.text || '')}">${d.market.kind === 'holiday' ? 'Holiday' : 'Early close'}</em>` : '';
      return `<li class="wk-d ${cls}"${cls === 'now' ? ' aria-current="date"' : ''}><div class="wk-dh">${esc(String(d.dow || '').slice(0, 3))} <small>${esc(shortDay(d.day))}</small>${mk}</div>
        <ul class="wk-r">${shown.length ? shown.map((r) => `<li><time>${esc(londonHm(r.t))}</time><span class="${r.country === 'USD' ? 'us' : ''}">${esc(r.country || '')} ${esc(decode(r.title))}</span></li>`).join('') : '<li class="none">No top release</li>'}${extra > 0 ? `<li class="wk-more"><time></time><span>+${extra} more</span></li>` : ''}</ul>
</li>`;
    }).join('');
    const oOld = wa.frame && wa.frame.odds && Date.parse(wa.frame.odds.meeting + 'T19:00:00Z') < Date.now();   // the odds of a Fed meeting that is over (23 Dec 2026)
    const expect = (wa.lines || []).filter((l) => !(oOld && /^Prediction markets on the /.test(l))).slice(0, 3).map((l) => { const s = words(String(l)); return `<li title="${esc(s)}">${esc(s.length > 240 ? s.slice(0, 237).replace(/\s+\S*$/, '') + '…' : s)}</li>`; }).join('');
    const heads = pickHeadlines(fc && fc.press, 5).map((p) => `<li><a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">${esc(decode(p.title))}</a><small>${esc(p.src || '')}${p.at ? ' · ' + esc(ago(p.at)) : ''}</small></li>`).join('');
    // over (23 Dec 2026): a plan whose week has ended is named as the last one, and its "what to expect" goes
    const html = `<div class="wk-h"><h2 id="hs-wk-t">${over ? 'The last week on file' : wa.next ? 'The week ahead' : 'This week'}.<i>${esc(shortDay(wa.from))} to ${esc(shortDay(wa.to))}</i></h2><a class="wk-go" href="/macro-desk#s-ahead">Week ahead on the Macro desk</a></div>
      ${lead ? `<p class="wk-lead">${lead}</p>` : ''}
      <ul class="wk-days" aria-label="The week day by day, top releases in London time">${days}</ul>
      <div class="wk-cols">${expect && !over ? `<div><h3>What to expect</h3><ul class="wk-x wk-e">${expect}</ul></div>` : ''}${heads ? `<div><h3>Headlines</h3><ul class="wk-x wk-n">${heads}</ul></div>` : ''}</div>
      <p class="wk-foot">From the Macro desk, updated ${esc(ago(wa.at) || '')}. Times are London. A plan and the news, not advice or a forecast.</p>`;
    if (box._h === html || (box._h && box.contains(D.activeElement))) return;   // drawn again only when something changed, never under the reader's keyboard
    box._h = html; box.innerHTML = html; box.hidden = false;
    { const row = box.querySelector('.wk-days'), n = box.querySelector('.wk-d.now'); if (row && n && row.scrollWidth > row.clientWidth) row.scrollLeft = n.offsetLeft - row.offsetLeft - 16; }   // a phone opens the strip on today
  }

  // 3 ── the Journal view
  const J = { shown: false, entries: null, trades: [], tradesAt: 0, busy: false, err: '', f: ls('ms-tj-f') || 'all', q: '', sym: '' };
  const tjKey = () => 'ms-tj-ct-' + (user() || 'x');
  try { const c = !onLive && JSON.parse(ss(tjKey()) || 'null'); if (c && Array.isArray(c.trades)) { J.trades = c.trades; J.tradesAt = c.at || 0; } } catch (e) {}
  async function api(method, body) {
    const r = await fetch('/api/trade-journal', { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'same-origin' });
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || 'Error ' + r.status); e.status = r.status; throw e; } return j;
  }
  async function loadEntries() { try { J.entries = (await api('GET')).entries || []; J.err = ''; } catch (e) { J.err = e.status === 401 ? 'Sign in again to open your journal.' : 'Your journal could not be read just now (' + e.message + ').'; if (!J.entries) J.entries = []; } }
  async function importCt(force) {
    if (!ls(sessKey()) || J.busy) return;
    if (!force && J.tradesAt && Date.now() - J.tradesAt < 10 * 60e3) return;
    J.busy = true; msg('Reading your closed trades from cTrader…'); drawJournal();
    try {
      const b = BAL.data && BAL.data.accounts ? BAL.data : await loadBalances(true);
      J.off = !b; if (!b && BAL.err && BAL.err.status !== 401) throw BAL.err;
      if (!b || b.linked === false) { msg(J.keep ? J.keep.text : ''); return; }
      const out = [], miss = [], cut = [];
      for (const a of b.accounts || []) {
        const s = a.error ? null : await ct({ action: 'summary', account: a.id, days: 90 }).catch((e) => { if (e.status === 401) throw e; return null; });
        if (s && Array.isArray(s.history)) { out.push(...groupDeals(s.history, { ...a, currency: (s.account && s.account.currency) || a.currency })); if (s.historyComplete === false) cut.push(accLabel(a)); }
        else { miss.push(accLabel(a)); out.push(...(J.trades || []).filter((t) => String(t.key || '').startsWith(a.id + ':'))); }   // it left the totals without a word (23 Dec 2026)
      }
      out.sort((p, q) => (p.closedAt < q.closedAt ? 1 : -1));
      J.trades = out; J.tradesAt = miss.length ? 0 : Date.now(); ss(tjKey(), JSON.stringify({ at: J.tradesAt, trades: out }));
      const gap = coverage(miss, cut, b.more || 0);
      if (gap) msg((J.keep && J.keep.ok ? J.keep.text + ' ' : '') + gap, true); else msg(J.keep ? J.keep.text : '', J.keep ? !J.keep.ok : false);
    } catch (e) { msg('cTrader could not be read just now (' + e.message + ').', true); }
    finally { J.busy = false; drawJournal(); }
  }
  function msg(t, err) { J.msg = t; J.msgErr = !!err; const m = $('tj-msg'); if (m) { m.textContent = t; m.classList.toggle('err', !!err); } }
  function frame() {
    const v = $('v-journal'); if (!v || v.dataset.built) return v; v.dataset.built = '1';
    v.innerHTML = `<header class="tj-head"><div>${onLive ? '<p>Your saved entries and notes are shared with your existing Journal. Select a broker account to bring in its closed trades.</p>' : '<h1 id="tj-h">Journal.</h1><p>Your trades and what you learned from them. The closed trades of the cTrader accounts you shared come in by themselves (view only); add any other trade by hand. Private to you.</p>'}</div>
      <div class="tj-act"><button type="button" class="tj-btn" id="tj-imp">Refresh from cTrader</button><button type="button" class="tj-btn pri" id="tj-add">Add a trade</button></div></header>
      <p class="tj-msg" id="tj-msg" role="status" aria-live="polite"></p>
      ${onLive ? '' : `<section class="tj-cn" id="tj-cn" aria-labelledby="tj-cn-t" hidden><div><h2 id="tj-cn-t">Connect your cTrader account</h2><p>Your closed trades then come into this journal by themselves, and your balance and live floating result show on Home. The link is <b>view only</b>: it cannot place, change or close a trade, and you can remove it any time on your Profile.</p></div>
        <form id="tj-cn-f" novalidate><label id="tj-cn-pwl">Your Aureum Desk password, to confirm it is you<input type="password" id="tj-cn-pw" autocomplete="current-password"></label><button type="submit" class="tj-btn pri" id="tj-cn-go">Connect cTrader</button><span class="tj-cn-m" id="tj-cn-m" role="status" aria-live="polite"></span></form>
        <p class="tj-cn-s">You sign in on cTrader's own page (id.ctrader.com) and tick the accounts to share. Your cTrader password never reaches this site.</p></section>`}
      <div class="tj-accs" id="tj-accs"></div>
      <div class="tj-stats" id="tj-stats" role="group" aria-label="Your results"></div>
      <div class="tj-bar"><div class="tj-seg" id="tj-seg" role="group" aria-label="Which trades"><button type="button" data-f="all">All</button><button type="button" data-f="todo">To review</button><button type="button" data-f="done">Journaled</button></div>
        <label class="sr" for="tj-sym">Market</label><select class="tj-in" id="tj-sym"><option value="">All markets</option></select>
        <label class="sr" for="tj-q">Search</label><input class="tj-in" id="tj-q" type="search" placeholder="Search notes, setups, tags" autocomplete="off"></div>
      <div id="tj-body"></div>
      <div class="tj-brk" id="tj-brk"></div>`;
    $('tj-add').addEventListener('click', () => edit(null));
    $('tj-imp').addEventListener('click', () => { if (onLive) { openLiveJournal(LJ.key,true); return; } if (!linked()) { const pw = $('tj-cn-pw'); (pw && !$('tj-cn-pwl').hidden ? pw : $('tj-cn-go')).focus(); return; } importCt(true); });
    $('tj-cn-f')?.addEventListener('submit', (e) => { e.preventDefault(); connect(); });
    $('tj-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; J.f = b.dataset.f; ls('ms-tj-f', J.f); drawJournal(); });
    $('tj-sym').addEventListener('change', (e) => { J.sym = e.target.value; drawJournal(); });
    let qt = 0; $('tj-q').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { J.q = e.target.value.trim().toLowerCase(); drawJournal(); }, 120); });
    $('tj-body').addEventListener('click', (e) => { const r = e.target.closest('[data-tj-row]'); if (r) edit(rowsNow().find((x) => rid(x) === r.dataset.tjRow) || null); });
    return v;
  }
  // The view-only link from the Journal itself (6 Dec 2026, owner: "On journal they can connect they ctrader from there"): the
  // member confirms their password once (a 30-day session for this browser), then signs in on cTrader's own page and ticks the
  // accounts to share. cTrader sends the browser back to the Desk, which brings it here (market-structure.html, 'ms-tj-back').
  const linked = () => !!ls(sessKey()) && !(BAL.data && BAL.data.linked === false);
  async function connect() {
    const go = $('tj-cn-go'), m = $('tj-cn-m'), pw = $('tj-cn-pw'), say = (t, err) => { m.textContent = t; m.classList.toggle('err', !!err); };
    if (!ls(sessKey()) && !pw.value) { say('Enter your Aureum Desk password first.', true); pw.focus(); return; }
    go.disabled = true; say('Opening cTrader…');
    try {
      if (!ls(sessKey())) { const u = user(), r = await ct({ action: 'session', user: u && u !== 'owner' ? u : '', pw: pw.value }); ls(sessKey(), r.session); pw.value = ''; }
      const st = await ct({ action: 'start' });
      try { sessionStorage.setItem('ms-tj-back', '1'); } catch (e) {}
      location.href = st.url;
    } catch (e) { go.disabled = false; drawConnect(); say(e.status === 401 ? 'Please enter your password again.' : e.status === 403 ? 'That password is not right.' : e.message || 'cTrader could not be opened. Try again.', true); if (!ls(sessKey())) pw.focus(); }
  }
  function drawConnect() {
    const c = $('tj-cn'), show = !onLive && signedIn() && ONLINE && !linked();
    if (c) { c.hidden = !show; if (show) $('tj-cn-pwl').hidden = !!ls(sessKey()); }
    const imp = $('tj-imp'); if (imp) imp.hidden = onLive ? !LJ.key : !linked();
  }
  const rid = (x) => x.id || x.key;
  const rowsNow = () => merge(onLive && LJ.key ?
    (J.entries || []).filter(e=>LJ.id && e.src === 'ct' && String(e.key||'').startsWith(LJ.id + ':')) :
    J.entries || [], J.trades || []);
  const stars = (n) => (n ? '★'.repeat(n) + '<span style="opacity:.3">' + '★'.repeat(5 - n) + '</span>' : '');
  const px = (v) => (v == null ? '—' : String(+v));
  function drawAccs() {
    const box = $('tj-accs'); if (!box) return;
    const old = oldAt(), accs = BAL.data && BAL.data.accounts ? BAL.data.accounts.filter((a) => !a.error) : [];
    box.innerHTML = accs.map((a) => `<div class="tj-acc"><span>${esc(accLabel(a))}${a.broker ? ' · ' + esc(a.broker) : ''}</span><b>${amt(a, 'b')}</b><i>${a.open ? 'Floating ' + amt(a, 'f', true) + ' · ' + a.open + ' open' : 'No open trade'}${old ? ', at ' + old : ''}</i></div>`).join('');
    box.hidden = !accs.length;
  }
  function drawJournal() {
    const v = frame(); if (!v || v.hidden) return;
    const imp = $('tj-imp'); if (imp) { imp.disabled = J.busy; imp.textContent = J.busy ? 'Reading cTrader…' : 'Refresh from cTrader'; }
    drawConnect();
    msg(J.err || J.msg || '', !!J.err || J.msgErr);
    drawAccs();
    [...$('tj-seg').querySelectorAll('[data-f]')].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === J.f)));
    if (J.entries === null) { $('tj-body').innerHTML = '<p class="tj-empty">Opening your journal…</p>'; $('tj-stats').innerHTML = ''; $('tj-brk').innerHTML = ''; return; }
    const all = rowsNow(), syms = [...new Set(all.map((x) => x.symbol).filter(Boolean))].sort();
    const sel = $('tj-sym'), want = '<option value="">All markets</option>' + syms.map((s) => `<option${s === J.sym ? ' selected' : ''}>${esc(s)}</option>`).join('');
    if (sel._h !== want) { sel._h = want; sel.innerHTML = want; }
    const rows = all.filter((x) => (J.f === 'todo' ? !noted(x) : J.f === 'done' ? noted(x) : true) && (!J.sym || x.symbol === J.sym)
      && (!J.q || [x.symbol, x.setup, x.notes, x.lesson, x.mood, ...(x.tags || [])].join(' ').toLowerCase().includes(J.q)));
    const S = stats(all.filter((x) => !J.sym || x.symbol === J.sym)), c = S.ccy;
    const planned = S.byPlan.find((g) => g.k === 'yes'), off = S.byPlan.filter((g) => g.k !== 'yes').reduce((a, g) => ({ n: a.n + g.n, net: r2(a.net + g.net) }), { n: 0, net: 0 });
    $('tj-stats').innerHTML = S.n ? `<div><span>Trades</span><b>${S.n}</b><small>${S.wins} won · ${S.losses} lost</small></div>
      <div><span>Win rate</span><b>${S.winRate == null ? '—' : Math.round(S.winRate * 100) + '%'}</b><small>break-even trades left out</small></div>
      <div><span>Net${c ? ' (' + esc(c) + ')' : ''}</span><b class="tj-amt ${tone(S.net)}">${money(S.net, c, true)}</b><small>${S.exp == null ? '' : money(S.exp, c, true) + ' a trade'}${S.rN ? ` · average ${rTxt(S.avgR)} over ${S.rN} with a stop` : ''}</small></div>
      <div><span>Average win</span><b class="tj-amt tj-pos">${S.avgWin == null ? '—' : money(S.avgWin, c)}</b><small>${S.avgWin != null && S.avgLoss ? (S.avgWin / -S.avgLoss).toFixed(2) + ' × the average loss' : ''}</small></div>
      <div><span>Average loss</span><b class="tj-amt tj-neg">${S.avgLoss == null ? '—' : money(S.avgLoss, c)}</b><small>${S.losses} losing trade${S.losses === 1 ? '' : 's'}</small></div>
      <div><span>Profit factor</span><b>${S.pf == null ? '—' : S.pf.toFixed(2)}</b><small>won ÷ lost</small></div>
      <div><span>Plan followed</span><b class="tj-amt ${planned ? tone(planned.net) : ''}">${planned ? money(planned.net, c, true) : '—'}</b><small>${planned ? planned.n + (planned.n === 1 ? ' trade' : ' trades') : 'mark "plan followed" on a trade'}${off.n ? ' · off plan ' + money(off.net, c, true) : ''}</small></div>
      <div><span>To review</span><b>${S.toReview}</b><small>${S.reviewed} journaled</small></div>${S.other || S.open ? `<p class="tj-out">${leftOut(S)}</p>` : ''}` : '';
    $('tj-stats').hidden = !S.n;
    if (!rows.length) {
      if (onLive && !all.length) {
        $('tj-body').innerHTML = '<div class="tj-empty">' + (J.busy ? 'Reading closed trades…' : LJ.key ? 'No trades to show for this account.' : 'No saved entries yet. Choose a connected account, or add a trade by hand.') + '</div>';
      } else $('tj-body').innerHTML = `<div class="tj-empty">${all.length ? 'No trade matches this filter.' : J.err ? '<b>Your entries are not shown.</b><br>Nothing is lost: they are read again the next time you open the Journal.' : ls(sessKey()) ? (J.busy ? 'Reading your closed trades…' : J.off ? '<b>Your cTrader trades are not shown.</b><br>cTrader does not answer just now. Nothing is lost: press Refresh in a while. You can also add a trade by hand.' : '<b>No closed trade yet.</b><br>Your cTrader trades of the last 90 days appear here once they close. You can also add a trade by hand.') : '<b>Your journal is empty.</b><br>Connect your cTrader account above and your closed trades come in by themselves, or add a trade by hand.'}</div>`;
    } else {
      let html = '', day = '', LIM = J.lim || 150; const dayNet = new Map();
      for (const x of rows) { const k = dayKey(x.closedAt); if ((x.ccy || '') === (c || '') && x.net != null) dayNet.set(k, r2((dayNet.get(k) || 0) + +x.net)); }
      rows.slice(0, LIM).forEach((x) => {
        const d = new Date(x.closedAt), k = dayKey(x.closedAt);
        if (k !== day) { day = k; const dn = dayNet.get(k); html += (html ? '</ul>' : '') + `<h2 class="tj-day">${esc(d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }))}${dn != null ? `<b class="tj-amt ${tone(dn)}">${money(dn, c, true)}</b>` : ''}</h2><ul class="tj-list">`; }
        const note = [x.setup && `<span><b>${esc(x.setup)}</b>${x.plan ? ' · plan ' + esc(x.plan === 'yes' ? 'followed' : x.plan === 'partly' ? 'partly followed' : 'not followed') : ''}</span>`, (x.notes || x.lesson) && `<small>${esc(x.lesson || x.notes)}</small>`].filter(Boolean).join('');
        html += `<li><button type="button" class="tj-row${x.pending ? ' pend' : ''}" data-tj-row="${esc(rid(x))}"><time>${esc(d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</time>
          <span class="tj-sym"><b>${esc(x.symbol)}</b><small><span class="tj-side ${x.side}">${x.side === 'buy' ? 'Buy' : 'Sell'}</span>${x.lots ? esc(x.lots) + (+x.lots === 1 ? ' lot' : ' lots') : ''}${x.src === 'ct' ? ` · ${x.live ? 'Live' : 'Demo'}${x.account ? ' ·' + esc(String(x.account).slice(-4)) : ''}` : ' · by hand'}</small></span>
          <span class="tj-px"><small>${px(x.entry)} → ${px(x.exit)}${rOf(x) == null ? '' : ' · ' + rTxt(rOf(x))}</small></span>
          <span class="tj-note">${note || (x.pending ? '<span class="tj-todo">Add your notes</span>' : '<small>No notes yet</small>')}${x.rating ? `<span class="tj-stars" aria-label="${x.rating} of 5">${stars(x.rating)}</span>` : ''}</span>
          <span class="tj-net tj-amt ${tone(x.net)}">${x.net == null ? '—' : money(x.net, x.ccy, true)}</span></button></li>`;
      });
      html += '</ul>' + (rows.length > LIM ? `<p style="text-align:center;margin-top:14px"><button type="button" class="tj-btn" id="tj-more">Show more (${rows.length - LIM})</button></p>` : '');
      $('tj-body').innerHTML = html;
      const m = $('tj-more'); if (m) m.addEventListener('click', () => { J.lim = LIM + 150; drawJournal(); });
    }
    const tbl = (title, list, label) => list.length ? `<section><h2>${title}</h2><table><thead><tr><th>${label}</th><th class="n">Trades</th><th class="n">Win rate</th><th class="n">Net</th></tr></thead><tbody>${list.slice(0, 8).map((g) => `<tr><td title="${esc(g.k)}">${esc(g.k)}</td><td class="n">${g.n}</td><td class="n">${g.winRate == null ? '—' : Math.round(g.winRate * 100) + '%'}</td><td class="n tj-amt ${tone(g.net)}">${money(g.net, c, true)}</td></tr>`).join('')}</tbody></table></section>` : '';
    $('tj-brk').innerHTML = tbl('By setup', S.bySetup, 'Setup') + tbl('By market', S.bySymbol, 'Market') + tbl('By mood', S.byMood, 'Mood');
  }

  function leftOut(S) {
    return [S.other ? `${S.other} trade${S.other === 1 ? '' : 's'} not counted above: ${S.other === 1 ? 'its result is' : 'their results are'} in another currency or ${S.other === 1 ? 'has' : 'have'} none set.` : '',
      S.open ? `${S.open} trade${S.open === 1 ? ' has' : 's have'} no result yet.` : ''].filter(Boolean).join(' ');
  }

  // the editor: notes on any trade; a trade added by hand also takes its facts
  function dlg() {
    let d = $('tj-dlg'); if (d) return d;
    d = D.createElement('dialog'); d.id = 'tj-dlg'; d.className = 'tj-dlg'; d.setAttribute('aria-labelledby', 'tj-dt'); D.body.appendChild(d);
    if (root.msKeepText) d._keep = root.msKeepText(d, { backdrop: true }); else d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    return d;
  }
  function edit(x) {
    const d = dlg(), man = !x || x.src !== 'ct', isNew = !x || x.pending || !x.id;
    const setups = [...new Set((J.entries || []).map((e) => e.setup).filter(Boolean))].slice(0, 40);
    const dtl = (iso) => { if (!iso) return ''; const t = new Date(iso); if (!isFinite(t)) return ''; const z = new Date(t.getTime() - t.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 16); };
    const e = x || { side: 'buy', closedAt: new Date().toISOString(), ccy: (BAL.data && BAL.data.accounts && (BAL.data.accounts.find((a) => a.currency) || {}).currency) || '' };
    const pick = (name, vals, cur, cls = '') => `<div class="tj-pick ${cls}">${vals.map((v) => `<label><input type="radio" name="${name}" value="${esc(v[0])}"${String(cur) === String(v[0]) ? ' checked' : ''}><span>${esc(v[1])}</span></label>`).join('')}</div>`;
    d.innerHTML = `<form method="dialog" id="tj-form" novalidate>
      <div class="tj-dh"><div><h2 id="tj-dt">${x ? `${esc(e.symbol)} <span class="tj-side ${e.side}">${e.side === 'buy' ? 'Buy' : 'Sell'}</span>` : 'Add a trade'}</h2>
        ${x ? `<p>${esc(new Date(e.closedAt).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${px(e.entry)} → ${px(e.exit)}${e.lots ? ' · ' + esc(e.lots) + (+e.lots === 1 ? ' lot' : ' lots') : ''} · <b class="tj-amt ${tone(e.net)}">${e.net == null ? '—' : money(e.net, e.ccy, true)}</b>${e.src === 'ct' ? ' · from cTrader' + (e.parts > 1 ? ', closed in ' + e.parts + ' parts' : '') : ''}</p>` : '<p>A trade from another platform, or one you want to keep a note of.</p>'}</div>
        <button type="button" class="tj-x" id="tj-x" aria-label="Close">×</button></div>
      ${man ? `<div class="tj-grid">
        <label class="tj-f"><span>Market</span><input class="tj-in" name="symbol" required maxlength="20" value="${esc(e.symbol || '')}" placeholder="XAUUSD" autocapitalize="characters"></label>
        <fieldset class="tj-f"><legend>Side</legend>${pick('side', [['buy', 'Buy'], ['sell', 'Sell']], e.side)}</fieldset>
        <label class="tj-f"><span>Closed</span><input class="tj-in" name="closedAt" type="datetime-local" required value="${esc(dtl(e.closedAt))}"></label>
        <label class="tj-f"><span>Lots</span><input class="tj-in" name="lots" inputmode="decimal" value="${esc(e.lots ?? '')}"></label>
        <label class="tj-f"><span>Entry</span><input class="tj-in" name="entry" inputmode="decimal" value="${esc(e.entry ?? '')}"></label>
        <label class="tj-f"><span>Exit</span><input class="tj-in" name="exit" inputmode="decimal" value="${esc(e.exit ?? '')}"></label>
        <label class="tj-f"><span>Result (net)</span><input class="tj-in" name="net" inputmode="decimal" value="${esc(e.net ?? '')}" placeholder="-25.40"></label>
        <label class="tj-f"><span>Currency</span><input class="tj-in" name="ccy" maxlength="3" value="${esc(e.ccy || '')}" placeholder="USD" autocapitalize="characters"></label>
      </div>` : ''}
      <div class="tj-grid">
        <label class="tj-f"><span>Setup</span><input class="tj-in" name="setup" maxlength="60" list="tj-setups" value="${esc(e.setup || '')}" placeholder="H1 QM after M15 CHoCH"><datalist id="tj-setups">${setups.map((s) => `<option value="${esc(s)}">`).join('')}</datalist></label>
        <label class="tj-f"><span>Stop</span><input class="tj-in" name="stop" inputmode="decimal" value="${esc(e.stop ?? '')}" placeholder="where the idea was wrong" title="With your first stop the journal shows the result in R: the move over the distance to the stop, before costs"></label>
      </div>
      <fieldset class="tj-f"><legend>Did you follow your plan?</legend>${pick('plan', [['yes', 'Yes'], ['partly', 'Partly'], ['no', 'No']], e.plan)}</fieldset>
      <fieldset class="tj-f"><legend>How did you feel?</legend>${pick('mood', MOODS.map((m) => [m, m]), e.mood)}</fieldset>
      <fieldset class="tj-f"><legend>Rate the trade (the decision, not the result)</legend>${pick('rating', [1, 2, 3, 4, 5].map((n) => [n, '★'.repeat(n)]), e.rating, 'tj-rate')}</fieldset>
      <label class="tj-f"><span>Notes</span><textarea class="tj-in" name="notes" maxlength="4000" placeholder="Why you took it, what the market showed, how you managed it">${esc(e.notes || '')}</textarea></label>
      <div class="tj-grid"><label class="tj-f"><span>Lesson</span><input class="tj-in" name="lesson" maxlength="600" value="${esc(e.lesson || '')}" placeholder="One thing to keep or change"></label>
        <label class="tj-f"><span>Tags</span><input class="tj-in" name="tags" maxlength="200" value="${esc((e.tags || []).join(', '))}" placeholder="london, news, a-plus"></label></div>
      <p class="tj-ferr" id="tj-ferr" role="alert"></p>
      <div class="tj-foot">${!isNew ? '<button type="button" class="tj-btn danger" id="tj-del">Delete</button>' : ''}<span class="sp"></span><button type="button" class="tj-btn" id="tj-cancel">Cancel</button><button type="submit" class="tj-btn pri" id="tj-save">${isNew ? 'Save to journal' : 'Save changes'}</button></div>
    </form>`;
    const close = () => d.close();
    $('tj-x').addEventListener('click', () => { if (d._keep) d._keep.ask(); else close(); }); $('tj-cancel').addEventListener('click', close);
    const del = $('tj-del'); if (del) del.addEventListener('click', async () => {
      if (root.msConfirm && !(await root.msConfirm(e.src === 'ct' ? 'Delete your notes on this trade? The trade stays in the list while cTrader still shows it.' : 'Delete this trade from your journal?', { title: 'Delete', ok: 'Delete', danger: true }))) return;
      try { await api('POST', { remove: e.id }); J.entries = (J.entries || []).filter((y) => y.id !== e.id); close(); drawJournal(); } catch (er) { $('tj-ferr').textContent = er.status ? er.message : 'Not deleted: no connection. Try again.'; } });
    $('tj-form').addEventListener('submit', async (ev) => {
      ev.preventDefault(); const f = new FormData(ev.target), g = (k) => { const v = f.get(k); return v == null ? '' : String(v).trim(); };
      const num = (k) => { const v = g(k); return v === '' ? null : root.msNum(v, k === 'exit' || k === 'stop' ? root.msNum(g('entry')) || e.entry : null); };
      const body = man ? { src: 'manual', ...(e.id ? { id: e.id } : {}), symbol: g('symbol'), side: g('side'), closedAt: g('closedAt') ? new Date(g('closedAt')).toISOString() : '', lots: num('lots'), entry: num('entry'), exit: num('exit'), net: num('net'), ccy: g('ccy').toUpperCase() || null }
        : { src: 'ct', ...(e.id ? { id: e.id } : {}), key: e.key, symbol: e.symbol, side: e.side, closedAt: e.closedAt, lots: e.lots, entry: e.entry, exit: e.exit, net: e.net, ccy: e.ccy, account: e.account, live: !!e.live };
      Object.assign(body, { stop: num('stop'), setup: g('setup'), plan: g('plan') || null, mood: g('mood') || null, rating: g('rating') ? +g('rating') : null, notes: g('notes'), lesson: g('lesson'), tags: g('tags') });
      if (man && (!body.symbol || !body.closedAt)) { $('tj-ferr').textContent = !body.symbol ? 'Enter the market, for example XAUUSD.' : 'Enter when the trade closed.'; return; }
      // a number that cannot be read is said, never dropped: an entry typed as "4050 area" used to be saved as empty
      const bad = [['lots', 'Lots', '0.10'], ['entry', 'Entry', '4050.5'], ['exit', 'Exit', '4062.5'], ['net', 'The result', '-25.40'], ['stop', 'Stop', '4041']].find((q) => typeof body[q[0]] === 'number' && !isFinite(body[q[0]]));
      if (bad) { $('tj-ferr').textContent = bad[1] + ' must be a number, for example ' + bad[2] + '.'; const i = ev.target.querySelector('[name="' + bad[0] + '"]'); if (i) i.focus(); return; }
      const sv = $('tj-save'); sv.disabled = true; $('tj-ferr').textContent = '';
      try { const r = await api('POST', { save: body }); const list = (J.entries || []).filter((y) => y.id !== r.entry.id); list.push(r.entry); J.entries = list; close(); if (onLive && man && LJ.key) { const picker = $('live-journal-account'); picker.value = ''; picker.dispatchEvent(new Event('change')); } else drawJournal(); }
      catch (er) { $('tj-ferr').textContent = er.status ? 'Not saved: ' + er.message : 'Not saved: no connection. What you typed is still here; try again.'; sv.disabled = false; }
    });
    d.showModal();
    const firstIn = d.querySelector(man && !x ? 'input[name="symbol"]' : 'input[name="setup"]'); if (firstIn) firstIn.focus();
  }

  // The owner workspace uses the same saved journal, with a selected Live account as its broker source.
  // No Profile password, broker order controls or live stream are mounted in this tab.
  const LJ = { key:'', id:null, seq:0, controller:null, at:0, pendingEntries:null };
  async function openLiveJournal(key, force = false) {
    if (!onLive || $('live-journal').hidden || $('app').hidden) return;
    frame();
    if (J.entries === null && !LJ.pendingEntries) {
      LJ.pendingEntries = loadEntries().finally(()=>{ LJ.pendingEntries = null; drawJournal(); });
    }
    if (key === LJ.key && !force && (J.busy || LJ.at && Date.now()-LJ.at < 300000)) { drawJournal(); return; }
    const seq = ++LJ.seq;
    if (LJ.controller) LJ.controller.abort();
    LJ.key = key; LJ.id = null; LJ.at = 0; LJ.controller = null; J.trades = []; J.busy = !!key;
    msg(key ? 'Reading closed trades from the selected account…' : '');
    drawJournal();
    if (!key) return;
    const cancel = LJ.controller = new AbortController();
    try {
      const r = await fetch('/api/ctrader-link',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'obsidian-v3-journal', account:key}),signal:cancel.signal});
      const j = await r.json();
      if (seq !== LJ.seq) return;
      if (!r.ok || j.state !== 'verified' || !/^[0-9]{1,20}$/.test(j.account?.id||'') || !Array.isArray(j.history))
        throw Error('Account history unavailable');
      LJ.id = j.account.id; LJ.at = Date.now(); J.trades = groupDeals(j.history, j.account);
      msg(j.historyComplete === true ? 'Includes up to 90 days of broker history.' : 'The broker history is incomplete; results reflect only the trades shown.', j.historyComplete !== true);
    } catch {
      if (seq === LJ.seq) msg('Could not load broker trades. Refresh this account or switch to Saved entries.', true);
    } finally {
      if (seq === LJ.seq) { LJ.controller = null; J.busy = false; drawJournal(); }
    }
  }
  root.msLiveTradeJournal = openLiveJournal;
  root.msTradeJournal = async function () {
    if (!signedIn() || !ONLINE) return;
    J.shown = true; frame();
    // back from cTrader's page (market-structure.html leaves the answer here)
    let back = null; try { back = JSON.parse(sessionStorage.getItem('ms-tj-msg') || 'null'); sessionStorage.removeItem('ms-tj-msg'); } catch (e) {}
    if (back && back.text) { J.err = ''; J.keep = { text: String(back.text).slice(0, 200), ok: !!back.ok }; msg(J.keep.text, !back.ok); if (back.ok) { BAL.data = null; BAL.sig = ''; J.tradesAt = 0; } }
    drawJournal(); liveCheck();
    if (J.entries === null) { await loadEntries(); drawJournal(); }
    if (ls(sessKey())) { if (!BAL.data) await loadBalances(true); importCt(false); }
  };
  root.addEventListener('hashchange', () => { J.shown = (location.hash || '').split('/')[0] === '#journal'; if (!J.shown) J.keep = null; });

  function start() {
    if (onLive) return;
    if (!signedIn() || !ONLINE) return;
    drawChips(); tick();
    const go = () => weekBrief().catch(() => {});
    if ('requestIdleCallback' in root) root.requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 800);
    // again every 5 minutes and on coming back to the tab (23 Dec 2026): it was drawn once a visit, so a tab left open kept yesterday's day, headlines and "min ago"
    let at = Date.now(); const again = () => { if (D.visibilityState !== 'visible' || Date.now() - at < 5 * 60e3) return; at = Date.now(); go(); };
    setInterval(again, 60e3); D.addEventListener('visibilitychange', again);
    if ((location.hash || '').split('/')[0] === '#journal') root.msTradeJournal();
  }
  const gate = root.msBootGate;
  if (gate && typeof gate.then === 'function') gate.then(start); else if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
