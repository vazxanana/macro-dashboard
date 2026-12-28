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
        ...(d.openedAt ? { openedAt: d.openedAt } : {}), net: d.net == null ? null : +d.net, gross: +d.gross || 0, costs: (+d.swap || 0) + (+d.commission || 0), closedAt: d.closedAt, parts: 1,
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
      if (s) { for (const f of ['symbol', 'side', 'lots', 'entry', 'exit', 'net', 'ccy', 'closedAt', 'openedAt', 'account', 'live']) if (t[f] != null) s[f] = t[f]; s.gross = t.gross; s.costs = t.costs; s.parts = t.parts; }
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

  // the week a day belongs to, by its Monday
  const weekKey = (iso) => { const d = new Date(iso); if (!isFinite(d)) return ''; d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayKey(d); };
  // the trades of each day or week, newest first; money only from trades in the main currency
  function periods(rows, keyOf, ccy) {
    const m = new Map();
    for (const x of rows || []) { const k = keyOf(x.closedAt); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    return [...m.entries()].map(([k, a]) => { const c = a.filter((x) => x.net != null && Number.isFinite(+x.net) && (x.ccy || '') === (ccy || '')), v = c.map((x) => +x.net);
      return { k, rows: a, n: a.length, counted: c.length, wins: v.filter((n) => n > 0).length, losses: v.filter((n) => n < 0).length, net: c.length ? r2(v.reduce((p, n) => p + n, 0)) : null, best: v.length ? Math.max(...v) : null, worst: v.length ? Math.min(...v) : null }; })
      .sort((a, b) => (a.k < b.k ? 1 : -1));
  }
  // the running total, oldest first, one point a trade
  const curve = (rows, ccy) => { let t = 0; return (rows || []).filter((x) => x.net != null && Number.isFinite(+x.net) && (x.ccy || '') === (ccy || '')).sort((a, b) => (a.closedAt < b.closedAt ? -1 : 1)).map((x) => (t = r2(t + +x.net))); };
  // the grade is the member's own rating of the decision (1 to 5), written as a school mark
  const GRADES = [null, ['D', 'Poor'], ['C', 'Weak'], ['B', 'Fair'], ['A', 'Solid'], ['A+', 'Excellent']];
  const gradeOf = (n) => GRADES[+n] || null;
  // money at risk to the written stop: the move to the stop at the money a point the trade itself was paid. Null when it cannot be known
  function riskOf(x) {
    const n = (v) => (v == null || v === '' ? NaN : +v), e = n(x && x.entry), q = n(x && x.exit), st = n(x && x.stop), g = n(x && x.gross), s = x && x.side === 'sell' ? -1 : 1, mv = s * (q - e);
    return s * (e - st) > 0 && g * mv > 0 ? r2(g / mv * s * (e - st)) : null;
  }
  // the broker's market name → our candles' market (/md/bars); null = no candles here
  const ALIAS = { gold: 'xau', goldusd: 'xau', xaueur: 'xaueur', xaugbp: 'xaugbp', xauusd: 'xau', silver: 'xag', xagusd: 'xag', xptusd: 'xpt', xpdusd: 'xpd', nas100: 'nas100', ndxusd: 'nas100', ustec: 'nas100', ustech: 'nas100', ustech100: 'nas100', us100: 'nas100', nasdaq100: 'nas100', ut100: 'nas100', nq: 'nas100', mnq: 'nas100',
    spx500: 'spx500', us500: 'spx500', sp500: 'spx500', es: 'spx500', mes: 'spx500', us30: 'us30', dj30: 'us30', ws30: 'us30', us2000: 'us2000', de40: 'de40', ger40: 'de40', de30: 'de40', ger30: 'de40', uk100: 'uk100', eu50: 'eu50', stoxx50: 'eu50', fr40: 'fr40', fra40: 'fr40', jp225: 'jp225', jpn225: 'jp225', au200: 'au200', aus200: 'au200', hk50: 'hk33', hk33: 'hk33',
    xbrusd: 'bco', ukoil: 'bco', brent: 'bco', xtiusd: 'wtico', usoil: 'wtico', wti: 'wtico', xngusd: 'natgas', natgas: 'natgas' };
  const FXC = /^(?:eurusd|gbpusd|audusd|nzdusd|usdjpy|usdcad|usdchf|eurgbp|eurjpy|eurchf|euraud|eurcad|eurnzd|gbpjpy|gbpchf|gbpaud|gbpcad|gbpnzd|audjpy|audnzd|audcad|audchf|nzdjpy|nzdcad|nzdchf|cadjpy|cadchf|chfjpy|usdmxn|usdzar|usdsek|usdnok|usdsgd|usdhkd|usdcnh|usdtry|usdpln)$/;
  function mktOf(sym) {
    const raw = String(sym || '').toLowerCase();
    for (const t of [raw.replace(/[^a-z0-9]/g, ''), raw.split(/[.\-_#]/)[0].replace(/[^a-z0-9]/g, ''), raw.replace(/[^a-z0-9]/g, '').replace(/(?:cash|raw|pro|ecn|m|c|i)$/, '')]) {
      if (Object.prototype.hasOwnProperty.call(ALIAS, t)) return ALIAS[t]; if (FXC.test(t)) return t;
    }
    return null;
  }

  const P = { weekKey, periods, curve, gradeOf, riskOf, mktOf, coverage, dayKey, groupDeals, merge, rOf, stats, pickHeadlines, noted, MOODS, PLAN };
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
.tj-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; margin: 10px 4px 18px; }
.tj-head h1 { margin: 0; font: 600 clamp(26px, 2.6vw, 34px)/1.1 var(--au-font, var(--sans)); letter-spacing: -.03em; color: var(--au-ink, var(--ink)); }
.tj-head #tj-view { margin-inline: auto; } .tj-lede { margin: 0 4px 14px; max-width: 80ch; color: var(--au-ink-2, var(--ink-dim)); font-size: 13.5px; line-height: 1.5; }
.tj-head p { margin: 5px 0 0; max-width: 62ch; color: var(--au-ink-2, var(--ink-dim)); font-size: 14.5px; line-height: 1.5; }
.tj-act { display: flex; flex-wrap: wrap; gap: 8px; }
.tj-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--au-line-strong, var(--line)); background: var(--au-surface, var(--panel)); color: var(--au-ink, var(--ink)); font: 500 13.5px var(--au-font, var(--sans)); cursor: pointer; text-decoration: none; }
.tj-btn:hover { background: var(--au-surface-2, var(--panel-raised)); }
.tj-btn.pri { background: var(--hz-on, var(--accent)); color: var(--hz-on-ink, #fff); border-color: transparent; box-shadow: var(--hz-on-shadow, none); }
.tj-btn:disabled { opacity: .55; cursor: progress; } .tj-btn:focus-visible, .tj-in:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 2px; }
.tj-btn.danger { color: var(--au-loss, var(--sell)); }
.tj-cn { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 10px 28px; align-items: center; margin: 0 0 18px; padding: 18px 22px; border-radius: 20px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); }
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
.tj-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 0 0 18px; border-radius: 16px; overflow: hidden; border: 1px solid var(--hz-edge, var(--line)); background: var(--hz-edge, var(--line)); }
@media (min-width: 760px) { .tj-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.tj-stats > div { padding: 13px 18px; display: grid; align-content: start; gap: 3px; background: var(--au-surface, var(--panel)); }
.tj-stats span { font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); } .tj-stats b { font: 600 16px/1.2 var(--au-font, var(--sans)); font-variant-numeric: tabular-nums; color: var(--au-ink, var(--ink)); } .tj-stats small { font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-lab { font: 600 11px/1 var(--au-font, var(--sans)); letter-spacing: .13em; text-transform: uppercase; color: var(--au-ink-2, var(--ink-dim)); }
.tj-ph { display: flex; align-items: center; gap: 12px; margin: 4px 4px 10px; min-height: 36px; } .tj-ph button { margin-left: auto; }
.tj-soft { display: inline-flex; align-items: center; gap: 7px; min-height: 36px; padding: 0 12px; border: 0; border-radius: 10px; background: none; color: var(--au-ink-2, var(--ink-dim)); font: 500 13px var(--au-font, var(--sans)); cursor: pointer; text-decoration: none; }
.tj-soft:hover { color: var(--au-ink, var(--ink)); background: color-mix(in srgb, var(--au-ink, #888) 6%, transparent); } .tj-soft:focus-visible, .tj-card:focus-visible, .tj-pd:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 2px; }
.tj-soft svg, .tj-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.tj-perf { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; margin: 0 0 12px; } @media (min-width: 1000px) { .tj-perf { grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr)); } }
.tj-kp { position: relative; overflow: hidden; display: grid; align-content: space-between; gap: 10px; min-height: 132px; padding: 18px 20px; box-sizing: border-box; border-radius: 16px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); box-shadow: var(--au-shadow, none); min-width: 0; }
.tj-kp > span { font-size: 13px; color: var(--au-ink-2, var(--ink-dim)); } .tj-kp b { position: relative; font: 600 clamp(22px, 2.3vw, 31px)/1.05 var(--au-font, var(--sans)); letter-spacing: -.03em; font-variant-numeric: tabular-nums; color: var(--au-ink, var(--ink)); overflow-wrap: anywhere; } .tj-kp b.tj-pos { color: var(--au-gain, var(--buy)); } .tj-kp b.tj-neg { color: var(--au-loss, var(--sell)); }
.tj-kp small { font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-kp svg { position: absolute; inset: auto 0 0 auto; width: 62%; height: 78%; } .tj-kp svg path { vector-effect: non-scaling-stroke; }
@media (max-width: 999px) { .tj-kp.big { grid-column: 1 / -1; } .tj-kp { min-height: 112px; padding: 15px 16px; } .tj-kp.last { grid-column: 1 / -1; min-height: 0; } }
.tj-stats > .tj-out { grid-column: 1 / -1; margin: 0; padding: 10px 16px; background: var(--au-surface, var(--panel)); font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-bar { display: flex; gap: 8px; align-items: center; margin: 0 0 12px; padding: 8px; border-radius: 14px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); box-shadow: var(--au-shadow, none); }
.tj-bar .tj-q { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; } .tj-bar .tj-q svg { position: absolute; left: 12px; width: 16px; height: 16px; fill: none; stroke: var(--au-ink-2, var(--ink-dim)); stroke-width: 1.7; stroke-linecap: round; pointer-events: none; }
.tj-bar .tj-q input { width: 100%; padding-left: 36px; border-color: transparent; background: var(--au-well, color-mix(in srgb, var(--au-ink, #888) 5%, transparent)); }
.tj-fp { display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: end; margin: 0 0 14px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); } .tj-fp[hidden] { display: none; }
.tj-fp > div, .tj-fp > label { display: grid; gap: 6px; font: 500 12.5px var(--au-font, var(--sans)); color: var(--au-ink-2, var(--ink-dim)); }
.tj-seg { display: inline-flex; padding: 3px; border-radius: 12px; border: 1px solid var(--hz-edge, var(--line)); background: color-mix(in srgb, var(--au-ink, #888) 7%, transparent); }
.tj-seg button { display: inline-flex; align-items: center; justify-content: center; border: 0; background: none; color: var(--au-ink-2, var(--ink-dim)); font: 500 13px var(--au-font, var(--sans)); min-height: 34px; min-width: 38px; padding: 0 13px; border-radius: 9px; cursor: pointer; }
.tj-seg button[aria-pressed="true"] { background: var(--hz-on, var(--accent)); color: var(--hz-on-ink, #fff); box-shadow: var(--hz-on-shadow, none); } .tj-seg button:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 1px; }
.tj-seg svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; } #tj-lay button { padding: 0 10px; }
.tj-cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; } @media (min-width: 900px) { .tj-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } } .tj-cards > li { min-width: 0; display: grid; }
.tj-card { display: flex; flex-direction: column; gap: 12px; width: 100%; box-sizing: border-box; text-align: left; padding: 16px; border-radius: 16px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); box-shadow: var(--au-shadow, none); color: var(--au-ink, var(--ink)); font: 13.5px/1.4 var(--au-font, var(--sans)); cursor: pointer; min-width: 0; font-variant-numeric: tabular-nums; }
.tj-cost { padding: 18px; margin: 0 0 18px; border-radius: 16px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); } .tj-cost h2 { margin: 0 0 4px; font-size: 16px; } .tj-cost-s { margin: 0; font-size: 13px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-cost ul { list-style: none; margin: 14px 0 10px; padding: 0; display: grid; gap: 2px; } .tj-cost li { display: grid; grid-template-columns: 104px minmax(110px, 1fr) minmax(60px, 1.2fr) auto; gap: 2px 14px; align-items: center; padding: 10px 0; border-top: 1px solid var(--au-line-soft, var(--line)); font-size: 14px; }
.tj-coach:not(:empty) { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--hz-edge, var(--line)); } .tj-coach h3 { margin: 0 0 6px; font-size: 14px; } .tj-coach p { margin: 0 0 10px; line-height: 1.55; max-width: 68ch; }
.tj-cd { font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); } .tj-cost li strong { text-align: right; font-variant-numeric: tabular-nums; } .tj-cost li small { grid-column: 2 / -1; font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); } .tj-cb { height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--au-ink, #888) 9%, transparent); } .tj-cb i { display: block; height: 100%; width: var(--w); border-radius: 3px; background: var(--au-ink-2, var(--ink-dim)); }
@media (max-width: 640px) { .tj-cost li { grid-template-columns: minmax(0, 1fr) auto; } .tj-cd, .tj-cb, .tj-cost li small { grid-column: 1 / -1; } .tj-cb { order: 1; } .tj-cost li small { order: 2; } }
.tj-drop { position: relative; display: grid; place-items: center; gap: 4px; padding: 26px 16px; margin: 14px 0; border: 1.5px dashed var(--au-line-strong, var(--line)); border-radius: 14px; text-align: center; cursor: pointer; font-size: 14px; color: var(--au-ink-2, var(--ink-dim)); } .tj-drop b { color: var(--au-ink, var(--ink)); } .tj-drop input { position: absolute; inset: 0; opacity: 0; cursor: pointer; } .tj-drop.on, .tj-drop:hover { background: color-mix(in srgb, var(--au-ink, #888) 5%, transparent); } .tj-drop:focus-within { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: 2px; }
.tj-im { padding: 20px 22px 18px; } .tj-im-n { font-size: 14px; margin: 10px 0; } .tj-im-c { margin: 12px 0; } .tj-im-c summary { cursor: pointer; font-size: 14px; min-height: 32px; } .tj-im-t { overflow-x: auto; } .tj-im-t table { width: 100%; border-collapse: collapse; font-size: 13px; white-space: nowrap; } .tj-im-t :is(th, td) { padding: 7px 10px 7px 0; text-align: left; border-bottom: 1px solid var(--au-line-soft, var(--line)); } .tj-im-t .n { text-align: right; }
.tj-card:hover { border-color: var(--au-line-strong, var(--line)); }
.tj-ct { display: flex; align-items: flex-start; gap: 10px; min-width: 0; } .tj-ct .tj-cp { margin-left: auto; text-align: right; white-space: nowrap; } .tj-cp b { display: block; font: 600 18px/1.15 var(--au-font, var(--sans)); letter-spacing: -.02em; } .tj-cp small { font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-ct strong { font: 600 16px/1.3 var(--au-font, var(--sans)); } .tj-cs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
.tj-gr { display: inline-grid; place-items: center; min-width: 32px; height: 28px; padding: 0 5px; box-sizing: border-box; border-radius: 8px; background: color-mix(in srgb, var(--au-ink, #888) 9%, transparent); font: 600 13px var(--au-font, var(--sans)); flex: none; }
.tj-tag { display: inline-flex; align-items: center; min-height: 24px; padding: 0 9px; border-radius: 7px; background: color-mix(in srgb, var(--au-ink, #888) 7%, transparent); color: var(--au-ink-2, var(--ink-dim)); font: 500 12px var(--au-font, var(--sans)); max-width: 100%; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tj-tag.up { letter-spacing: .04em; font-size: 11px; font-weight: 600; color: var(--au-ink, var(--ink)); }
.tj-mini { display: block; position: relative; height: 150px; border-radius: 12px; overflow: hidden; background: var(--au-well, color-mix(in srgb, var(--au-ink, #888) 4%, transparent)); } .tj-mini em { position: absolute; inset: 0; display: grid; place-items: center; font: 12.5px var(--au-font, var(--sans)); font-style: normal; color: var(--au-ink-2, var(--ink-dim)); }
.tj-svg { display: block; width: 100%; height: 100%; } .tj-svg .u { fill: var(--au-gain, var(--buy)); stroke: var(--au-gain, var(--buy)); } .tj-svg .d { fill: var(--au-loss, var(--sell)); stroke: var(--au-loss, var(--sell)); } .tj-svg .ln { stroke: var(--au-ink-2, var(--ink-dim)); stroke-width: 1; stroke-dasharray: 4 4; } .tj-svg .ln.x { stroke: var(--au-ink, var(--ink)); stroke-dasharray: none; } .tj-svg .ln.s { stroke-dasharray: 1 4; }
.tj-svg text { font: 500 11px var(--au-font, var(--sans)); fill: var(--au-ink-2, var(--ink-dim)); font-variant-numeric: tabular-nums; } .tj-svg .gr { stroke: var(--hz-edge, var(--line)); stroke-width: 1; } .tj-svg .tg { fill: var(--au-ink, var(--ink)); } .tj-svg .tg + text { fill: var(--au-surface-solid, var(--au-solid, #fff)); font-weight: 600; } .tj-svg .dot { fill: var(--au-ink, var(--ink)); stroke: var(--au-surface-solid, #fff); stroke-width: 2; }
.tj-cn1 { margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--au-ink-2, var(--ink-dim)); }
.tj-sc { display: grid; gap: 6px; margin-top: auto; } .tj-sc > span:first-child { display: flex; justify-content: space-between; font-size: 12px; color: var(--au-ink-2, var(--ink-dim)); } .tj-sc i { display: block; height: 5px; border-radius: 5px; background: color-mix(in srgb, var(--au-ink, #888) 11%, transparent); overflow: hidden; } .tj-sc i::before { content: ""; display: block; height: 100%; width: var(--w); border-radius: inherit; background: linear-gradient(90deg, color-mix(in srgb, var(--au-ink, #888) 45%, transparent), var(--au-ink, var(--ink))); }
.tj-pds { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); }
.tj-pd { display: grid; gap: 12px; width: 100%; box-sizing: border-box; text-align: left; padding: 18px; border-radius: 16px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); box-shadow: var(--au-shadow, none); color: var(--au-ink, var(--ink)); font: 13px/1.4 var(--au-font, var(--sans)); cursor: pointer; font-variant-numeric: tabular-nums; min-width: 0; }
.tj-pd:hover { border-color: var(--au-line-strong, var(--line)); } .tj-pd > span:first-child { font-weight: 500; color: var(--au-ink-2, var(--ink-dim)); } .tj-pd > b { font: 600 26px/1.05 var(--au-font, var(--sans)); letter-spacing: -.03em; } .tj-pd small { font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-bars { display: flex; align-items: stretch; gap: 5px; height: 74px; } .tj-bars > span { flex: 1; min-width: 0; max-width: 46px; display: grid; grid-template-rows: 1fr auto; gap: 5px; text-align: center; font-size: 11px; color: var(--au-ink-2, var(--ink-dim)); } .tj-bars i { position: relative; display: block; border-radius: 6px; background: color-mix(in srgb, var(--au-ink, #888) 5%, transparent); overflow: hidden; } .tj-bars i::before { content: ""; position: absolute; inset: auto 0 0; height: var(--h, 0); border-radius: 6px; background: linear-gradient(180deg, var(--au-gain, var(--buy)), color-mix(in srgb, var(--au-gain, var(--buy)) 45%, transparent)); } .tj-bars i.dn::before { inset: 0 0 auto; background: linear-gradient(0deg, var(--au-loss, var(--sell)), color-mix(in srgb, var(--au-loss, var(--sell)) 45%, transparent)); }
.tj-dayon { display: flex; align-items: center; gap: 10px; margin: 0 4px 6px; font-size: 13px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-pg { display: grid; gap: 14px; } .tj-ptop { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; } .tj-ptop h1, .tj-ptop h2 { margin: 0; font: 600 22px/1.2 var(--au-font, var(--sans)); letter-spacing: -.02em; color: var(--au-ink, var(--ink)); } .tj-ptop .sp { flex: 1; }
.tj-box { padding: 18px 20px; border-radius: 16px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); box-shadow: var(--au-shadow, none); min-width: 0; box-sizing: border-box; }
.tj-sum { display: flex; align-items: center; gap: 12px 20px; flex-wrap: wrap; } .tj-sum p { margin: 0; color: var(--au-ink-2, var(--ink-dim)); font-size: 13px; } .tj-sum p b { display: block; color: var(--au-ink, var(--ink)); font: 600 15px/1.35 var(--au-font, var(--sans)); } .tj-sum > b { margin-left: auto; font: 600 clamp(24px, 3vw, 34px)/1 var(--au-font, var(--sans)); letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
.tj-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin: 18px 0 0; text-align: center; } @media (min-width: 640px) { .tj-facts { grid-template-columns: repeat(4, minmax(0, 1fr)); } } .tj-facts dt { margin-bottom: 6px; } .tj-facts dd { margin: 0; font: 600 14.5px/1.3 var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.tj-two { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); align-items: start; } @media (min-width: 1000px) { .tj-two { grid-template-columns: minmax(300px, 5fr) minmax(0, 9fr); } }
.tj-tabs { display: grid; grid-template-columns: 1fr 1fr; margin: -6px 0 16px; border-bottom: 1px solid var(--hz-edge, var(--line)); } .tj-tabs button { min-height: 42px; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; background: none; color: var(--au-ink-2, var(--ink-dim)); font: 500 13.5px var(--au-font, var(--sans)); cursor: pointer; } .tj-tabs button[aria-current="true"] { color: var(--au-ink, var(--ink)); border-bottom-color: var(--au-ink, var(--ink)); } .tj-tabs button:focus-visible { outline: 2px solid var(--au-accent, var(--accent)); outline-offset: -2px; }
.tj-kv { margin: 0; display: grid; gap: 11px; } .tj-kv > div { display: flex; justify-content: space-between; gap: 14px; font-size: 13.5px; } .tj-kv dt { color: var(--au-ink-2, var(--ink-dim)); } .tj-kv dd { margin: 0; text-align: right; font-weight: 600; color: var(--au-ink, var(--ink)); font-variant-numeric: tabular-nums; } .tj-kv dd.tj-pos { color: var(--au-gain, var(--buy)); } .tj-kv dd.tj-neg { color: var(--au-loss, var(--sell)); }
.tj-sect { margin: 18px 0 0; } .tj-sect .tj-lab { display: block; margin: 0 0 9px; } .tj-txt { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.55; font-size: 14px; color: var(--au-ink, var(--ink)); }
.tj-ch { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin: 0 0 10px; } .tj-ch h3 { margin: 0; font: 600 14.5px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); } .tj-ch .tj-seg button { min-width: 0; padding: 0 10px; min-height: 32px; } .tj-ch a { margin-left: auto; }
.tj-big { position: relative; height: 420px; } .tj-big em { position: absolute; inset: 0; display: grid; place-items: center; font-style: normal; color: var(--au-ink-2, var(--ink-dim)); font-size: 13.5px; text-align: center; } .tj-cap { margin: 8px 0 0; min-height: 1.4em; font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); font-variant-numeric: tabular-nums; }
@media (max-width: 760px) { #tj-back { order: -3; margin-left: -8px; } .tj-ptop > .tj-btn { order: -2; margin-left: auto; } .tj-ptop .sp { order: -1; flex: 0 0 100%; } .tj-big { height: 320px; } .tj-box { padding: 16px; } .tj-seg button, .tj-soft { min-height: 40px; } #tj-view { width: 100%; } #tj-view button { flex: 1; } }
.tj-in { min-height: 38px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--au-line-strong, var(--line)); background: var(--au-surface, var(--panel-raised)); color: var(--au-ink, var(--ink)); font: 14px var(--au-font, var(--sans)); min-width: 0; }
textarea.tj-in { padding: 10px 12px; min-height: 110px; resize: vertical; line-height: 1.5; }
.tj-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.tj-day { margin: 20px 4px 12px; font: 600 14px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); display: flex; align-items: center; gap: 12px; } .tj-day::after { content: ""; order: 1; flex: 1; height: 1px; background: var(--au-line-strong, var(--line)); } .tj-day small { font-weight: 400; font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-day b { order: 2; font-weight: 500; font-variant-numeric: tabular-nums; }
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
.tj-learn { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 16px; margin: 26px 0 0; align-items: start; } .tj-learn:empty { display: none; }
.tj-learn section { padding: 18px; border-radius: 20px; border: 1px solid var(--hz-edge, var(--line)); background: var(--au-surface, var(--panel)); min-width: 0; }
.tj-learn h2, .tj-ex h3 { margin: 0 0 8px; font: 600 15px var(--au-font, var(--sans)); color: var(--au-ink, var(--ink)); } .tj-learn p, .tj-ex p { margin: 0 0 8px; font-size: 13.5px; line-height: 1.55; color: var(--au-ink-2, var(--ink-dim)); max-width: 68ch; } .tj-learn p b { color: var(--au-ink, var(--ink)); font-weight: 600; }
.tj-learn ul { list-style: none; margin: 0; padding: 0; } .tj-learn li { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 8px 0; border-top: 1px solid var(--hz-edge, var(--line)); font-size: 13.5px; } .tj-learn li b { font-weight: 600; font-variant-numeric: tabular-nums; } .tj-learn li small { grid-column: 1 / -1; font-size: 12.5px; color: var(--au-ink-2, var(--ink-dim)); }
.tj-ex { margin-top: 16px; } .tj-xr { display: grid; grid-template-columns: minmax(0, 15em) minmax(60px, 1fr) 5.2em; gap: 10px; align-items: center; padding: 5px 0; font-size: 13.5px; color: var(--au-ink, var(--ink)); } .tj-xr.tj-mine { font-weight: 600; } .tj-xr i { display: block; position: relative; height: 10px; border-radius: 5px; background: color-mix(in srgb, currentColor 7%, transparent); }
.tj-xr i::after { content: ''; position: absolute; inset-block: 0; left: var(--l); width: var(--w); min-width: 2px; border-radius: 5px; background: var(--c); } .tj-xr b { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; } .tj-learn .tj-xr { grid-template-columns: minmax(0, 11em) minmax(40px, 1fr) 4.8em; }
@media (max-width: 640px) { .tj-xr, .tj-learn .tj-xr { grid-template-columns: minmax(0, 1fr) 5.2em; gap: 3px 10px; } .tj-xr i { grid-column: 1 / -1; grid-row: 2; } }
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
  async function ct(body, signal) {
    const key = sessKey(), token = ls(key);
    const r = await fetch('/api/ctrader-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, session: token }), signal, cache: 'no-store', credentials: 'same-origin' });
    const j = await r.json().catch(() => ({}));
    if (signal?.aborted || key !== sessKey() || token !== ls(key)) throw new Error('Account connection changed');
    if (r.status === 401) ls(key, null);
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
    // A live reading supersedes any pending fallback for this session.
    if (BAL.pending) { BAL.pending.abort(); BAL.pending = null; BAL.busy = false; }
    BAL.data = d; BAL.at = Date.now(); BAL.err = null;
    root.dispatchEvent(new CustomEvent('ms:bal', { detail: d }));   // Home's open risk (assets/desk-guard.js)
    const sig = JSON.stringify([d.linked, d.more, (d.accounts || []).map((a) => [a.id, a.error || '', a.currency, a.open, a.live, a.login, a.broker])]);
    if (sig !== BAL.sig) { NUM.clear(); BAL.sig = sig; drawChips(); if (popOpen()) drawPop(); if (J.shown) drawAccs(); }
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
    const pending = BAL.pending = new AbortController();
    BAL.busy = true;
    try {
      const d = await ct({ action: 'balances' }, pending.signal);
      if (BAL.pending === pending) { BAL.pending = null; BAL.busy = false; applyBal(d); }
    } catch (e) {
      if (BAL.pending !== pending) return BAL.data;
      BAL.err = e;
      if (e.status === 401) { resetBalances(); return null; }
      BAL.sig = ''; drawChips(); if (J.shown) drawAccs();
    } finally {
      if (BAL.pending === pending) { BAL.pending = null; BAL.busy = false; }
    }
    return BAL.data;
  }
  // the 60-second read stands in while the live stream is not running (not linked, a failed stream, an older server)
  function tick() { clearTimeout(BAL.timer); if (D.visibilityState === 'visible' && !LIVE.on) loadBalances(false); liveCheck(); BAL.timer = setTimeout(tick, 60e3); }
  D.addEventListener('visibilitychange', () => { if (D.visibilityState === 'visible' && Date.now() - BAL.at > 55e3) tick(); else liveCheck(); });
  // the Profile's link flow stores the session: pick it up when the member comes back to this tab
  function resetBalances() {
    liveClose();
    BAL.pending?.abort(); BAL.pending = null; BAL.busy = false;
    BAL.data = null; BAL.at = 0; BAL.sig = ''; BAL.err = null;
    if (raf) root.cancelAnimationFrame(raf);
    raf = lastT = 0; NUM.clear();
    drawChips(); drawPop(); drawAccs();
    root.dispatchEvent(new CustomEvent('ms:bal', { detail: { linked:false, accounts:[] } }));
  }
  root.addEventListener('storage', (e) => {
    if (e.key === null || e.key === sessKey()) { resetBalances(); tick(); }
  });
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
    const key = sessKey(), token = ls(key);
    const current = () => LIVE.ctl === ctl && key === sessKey() && token === ls(key);
    try {
      const r = await fetch('/api/ctrader-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'live', session: token }), cache: 'no-store', credentials: 'same-origin', signal: ctl.signal });
      if (!current()) return;
      if (r.status === 401) { ls(key, null); resetBalances(); }
      else if (!r.ok || !/event-stream/.test(r.headers.get('content-type') || '') || !r.body) { const j = r.ok ? await r.json().catch(() => null) : null; if (j && current()) applyBal(j); }
      else {
        const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
        for (;;) {
          const { value, done } = await rd.read(); if (!current()) return; if (done) break;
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
    finally { if (LIVE.ctl === ctl && !current()) resetBalances(); }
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
  const J = { shown: false, entries: null, trades: [], tradesAt: 0, busy: false, err: '', f: ls('ms-tj-f') || 'all', q: '', sym: '', side: '', v: 'trades', day: '', week: '', lay: ls('ms-tj-lay') === 'list' ? 'list' : 'grid', open: '', tab: 'stats', tf: '15m' };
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
    v.innerHTML = `<div id="tj-main"><header class="tj-head"><div>${onLive ? '' : '<h1 id="tj-h">Trade Journal</h1>'}<p id="tj-count" aria-live="polite"></p></div>
      <div class="tj-seg" id="tj-view" role="group" aria-label="Show the journal by"><button type="button" data-v="trades">Trades</button><button type="button" data-v="daily">Daily</button><button type="button" data-v="weekly">Weekly</button></div>
      <div class="tj-act"><button type="button" class="tj-btn" id="tj-imp">Refresh from cTrader</button><button type="button" class="tj-btn" id="tj-file">Import a file</button><button type="button" class="tj-btn pri" id="tj-add"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Log trade</button></div></header>
      ${onLive ? '<p class="tj-lede">Your saved entries and notes are shared with your existing Journal. Select a broker account to bring in its closed trades.</p>' : ''}
      <p class="tj-msg" id="tj-msg" role="status" aria-live="polite"></p>
      ${onLive ? '' : `<section class="tj-cn" id="tj-cn" aria-labelledby="tj-cn-t" hidden><div><h2 id="tj-cn-t">Connect your cTrader account</h2><p>Your closed trades then come into this journal by themselves, and your balance and live floating result show on Home. The link is <b>view only</b>: it cannot place, change or close a trade, and you can remove it any time on your Profile.</p></div>
        <form id="tj-cn-f" novalidate><label id="tj-cn-pwl">Your Aureum Desk password, to confirm it is you<input type="password" id="tj-cn-pw" autocomplete="current-password"></label><button type="submit" class="tj-btn pri" id="tj-cn-go">Connect cTrader</button><span class="tj-cn-m" id="tj-cn-m" role="status" aria-live="polite"></span></form>
        <p class="tj-cn-s">You sign in on cTrader's own page (id.ctrader.com) and tick the accounts to share. Your cTrader password never reaches this site.</p></section>`}
      <div class="tj-accs" id="tj-accs"></div>
      <div class="tj-ph" id="tj-ph"><span class="tj-lab">Performance</span><button type="button" class="tj-soft" id="tj-hidepl"></button></div>
      <div class="tj-perf" id="tj-perf" role="group" aria-label="Your results"></div>
      <div class="tj-stats" id="tj-stats" role="group" aria-label="More of your results"></div>
      <section class="tj-cost" id="tj-cost" aria-labelledby="tj-cost-t" hidden></section>
      <div class="tj-bar"><button type="button" class="tj-soft" id="tj-fb" aria-expanded="false" aria-controls="tj-fp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg><span>Filters</span></button>
        <label class="sr" for="tj-q">Search</label><span class="tj-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input class="tj-in" id="tj-q" type="search" placeholder="Search symbol, setup, notes" autocomplete="off"></span>
        <div class="tj-seg" id="tj-lay" role="group" aria-label="Layout"><button type="button" data-l="grid" aria-label="Cards" title="Cards"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg></button><button type="button" data-l="list" aria-label="List" title="List"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></div></div>
      <div class="tj-fp" id="tj-fp" hidden><div>Notes<div class="tj-seg" id="tj-seg" role="group" aria-label="Which trades"><button type="button" data-f="all">All</button><button type="button" data-f="todo">To review</button><button type="button" data-f="done">Journaled</button></div></div>
        <div>Side<div class="tj-seg" id="tj-sd" role="group" aria-label="Side"><button type="button" data-s="">Both</button><button type="button" data-s="buy">Long</button><button type="button" data-s="sell">Short</button></div></div>
        <label for="tj-sym">Market<select class="tj-in" id="tj-sym"><option value="">All markets</option></select></label></div>
      <div id="tj-body"></div>
      <div class="tj-learn" id="tj-learn"></div><div class="tj-brk" id="tj-brk"></div></div><div id="tj-page" hidden></div>`;
    $('tj-add').addEventListener('click', () => edit(null)); $('tj-file').addEventListener('click', importFile);
    $('tj-cost').addEventListener('click', (e) => { if (e.target.closest('[data-cost]')) { J.costAll = !J.costAll; drawJournal(); const b = $('tj-cost').querySelector('[data-cost]'); if (b) b.focus(); } });
    $('tj-imp').addEventListener('click', () => { if (onLive) { openLiveJournal(LJ.key,true); return; } if (!linked()) { const pw = $('tj-cn-pw'); (pw && !$('tj-cn-pwl').hidden ? pw : $('tj-cn-go')).focus(); return; } importCt(true); });
    $('tj-cn-f')?.addEventListener('submit', (e) => { e.preventDefault(); connect(); });
    $('tj-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; J.f = b.dataset.f; ls('ms-tj-f', J.f); drawJournal(); });
    $('tj-sym').addEventListener('change', (e) => { J.sym = e.target.value; drawJournal(); });
    let qt = 0; $('tj-q').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { J.q = e.target.value.trim().toLowerCase(); drawJournal(); }, 120); });
    $('tj-body').addEventListener('click', (e) => {
      const r = e.target.closest('[data-tj-row]'), p = e.target.closest('[data-tj-p]'), all = e.target.closest('[data-tj-all]');
      if (r) { const x = rowsNow().find((y) => rid(y) === r.dataset.tjRow); if (x) openTrade(x); }
      else if (p) { J.day = J.v === 'daily' ? p.dataset.tjP : ''; J.week = J.v === 'weekly' ? p.dataset.tjP : ''; J.v = 'trades'; drawJournal(); const b = $('tj-body'); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); const f = b.querySelector('[data-tj-all]'); if (f) f.focus({ preventScroll: true }); }
      else if (all) { J.v = J.week ? 'weekly' : 'daily'; J.day = J.week = ''; drawJournal(); }
    });
    $('tj-view').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; J.v = b.dataset.v; J.day = J.week = ''; drawJournal(); });
    $('tj-lay').addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b) return; J.lay = b.dataset.l; ls('ms-tj-lay', J.lay === 'list' ? 'list' : null); drawJournal(); });
    $('tj-sd').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; J.side = b.dataset.s; drawJournal(); });
    $('tj-fb').addEventListener('click', () => { const p = $('tj-fp'); p.hidden = !p.hidden; $('tj-fb').setAttribute('aria-expanded', String(!p.hidden)); });
    if (J.f !== 'all') { $('tj-fp').hidden = false; $('tj-fb').setAttribute('aria-expanded', 'true'); }
    $('tj-hidepl').addEventListener('click', () => { const on = !D.documentElement.classList.contains('tj-hide'); D.documentElement.classList.toggle('tj-hide', on); ls(hideKey, on ? '1' : null); hideBtn(); });
    pageEvents($('tj-page'));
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
    hideBtn(); drawPage();
    const imp = $('tj-imp'); if (imp) { imp.disabled = J.busy; imp.textContent = J.busy ? 'Reading cTrader…' : 'Refresh from cTrader'; }
    drawConnect();
    msg(J.err || J.msg || '', !!J.err || J.msgErr);
    drawAccs();
    [...$('tj-seg').querySelectorAll('[data-f]')].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === J.f)));
    const press = (id, at, val) => [...$(id).querySelectorAll('button')].forEach((b) => b.setAttribute('aria-pressed', String((b.dataset[at] || '') === val)));
    press('tj-view', 'v', J.v); press('tj-lay', 'l', J.lay); press('tj-sd', 's', J.side); $('tj-lay').hidden = J.v !== 'trades';
    const nf = (J.f !== 'all') + !!J.side + !!J.sym; $('tj-fb').querySelector('span').textContent = nf ? `Filters (${nf})` : 'Filters';
    if (J.entries === null) { $('tj-count').textContent = ''; $('tj-body').innerHTML = '<p class="tj-empty">Opening your journal…</p>'; $('tj-stats').innerHTML = $('tj-perf').innerHTML = ''; $('tj-stats').hidden = $('tj-perf').hidden = $('tj-ph').hidden = true; $('tj-brk').innerHTML = ''; $('tj-cost').hidden = true; return; }
    const all = rowsNow(), syms = [...new Set(all.map((x) => x.symbol).filter(Boolean))].sort();
    const sel = $('tj-sym'), want = '<option value="">All markets</option>' + syms.map((s) => `<option${s === J.sym ? ' selected' : ''}>${esc(s)}</option>`).join('');
    if (sel._h !== want) { sel._h = want; sel.innerHTML = want; }
    const rows = all.filter((x) => (J.f === 'todo' ? !noted(x) : J.f === 'done' ? noted(x) : true) && (!J.sym || x.symbol === J.sym) && (!J.side || x.side === J.side)
      && (!J.day || dayKey(x.closedAt) === J.day) && (!J.week || weekKey(x.closedAt) === J.week)
      && (!J.q || [x.symbol, x.setup, x.notes, x.lesson, x.mood, ...(x.tags || [])].join(' ').toLowerCase().includes(J.q)));
    const pool = all.filter((x) => (!J.sym || x.symbol === J.sym) && (!J.side || x.side === J.side)), S = stats(pool), c = S.ccy;
    $('tj-count').textContent = all.length ? `${all.length} trade${all.length === 1 ? '' : 's'} logged` : onLive ? '' : 'Private to you';
    const planned = S.byPlan.find((g) => g.k === 'yes'), off = S.byPlan.filter((g) => g.k !== 'yes').reduce((a, g) => ({ n: a.n + g.n, net: r2(a.net + g.net) }), { n: 0, net: 0 });
    const ratio = S.avgWin != null && S.avgLoss ? S.avgWin / -S.avgLoss : null, P0 = periods(pool, () => 'all', c)[0] || {};
    $('tj-perf').innerHTML = S.n ? `<div class="tj-kp big"><span>Total P&amp;L${J.sym || J.side ? ' · ' + esc([J.sym, J.side === 'buy' ? 'long' : J.side === 'sell' ? 'short' : ''].filter(Boolean).join(', ')) : ''}</span>${spark(curve(pool, c))}<b class="tj-amt ${tone(S.net)}">${money(S.net, c, true)}</b><small>${S.wins}W / ${S.losses}L</small></div>
      <div class="tj-kp"><span>Win rate</span><b>${S.winRate == null ? '—' : (S.winRate * 100).toFixed(1) + '%'}</b><small>${S.n} trade${S.n === 1 ? '' : 's'}, break-even left out</small></div>
      <div class="tj-kp"><span>Win / loss size</span><b>${ratio == null ? '—' : ratio.toFixed(2) + '×'}</b><small>Profit factor ${S.pf == null ? '—' : S.pf.toFixed(2)}</small></div>
      <div class="tj-kp last"><span>Average win</span><b class="tj-amt">${S.avgWin == null ? '—' : money(S.avgWin, c)}</b><small>Average loss <span class="tj-amt">${S.avgLoss == null ? '—' : money(-S.avgLoss, c)}</span></small></div>` : '';
    $('tj-stats').innerHTML = S.n ? `<div><span>A trade, on average</span><b class="tj-amt">${S.exp == null ? '—' : money(S.exp, c, true)}</b><small>${S.rN ? `${rTxt(S.avgR)} over ${S.rN} with a stop` : 'add your stop to see R'}</small></div>
      <div><span>Best and worst</span><b class="tj-amt">${money(P0.best, c, true, true)} / ${money(P0.worst, c, true, true)}</b><small>one trade</small></div>
      <div><span>Plan followed</span><b class="tj-amt ${planned ? tone(planned.net) : ''}">${planned ? money(planned.net, c, true) : '—'}</b><small>${planned ? planned.n + (planned.n === 1 ? ' trade' : ' trades') : 'mark it on a trade'}${off.n ? ' · off plan ' + money(off.net, c, true) : ''}</small></div>
      <div><span>To review</span><b>${S.toReview}</b><small>${S.reviewed} journaled</small></div>${S.other || S.open ? `<p class="tj-out">${leftOut(S)}</p>` : ''}` : '';
    $('tj-stats').hidden = $('tj-perf').hidden = $('tj-ph').hidden = !S.n;
    drawCosts(pool, c);
    if (!rows.length) {
      if (onLive && !all.length) {
        $('tj-body').innerHTML = '<div class="tj-empty">' + (J.busy ? 'Reading closed trades…' : LJ.key ? 'No trades to show for this account.' : 'No saved entries yet. Choose a connected account, or add a trade by hand.') + '</div>';
      } else $('tj-body').innerHTML = `<div class="tj-empty">${all.length ? 'No trade matches this filter.' : J.err ? '<b>Your entries are not shown.</b><br>Nothing is lost: they are read again the next time you open the Journal.' : ls(sessKey()) ? (J.busy ? 'Reading your closed trades…' : J.off ? '<b>Your cTrader trades are not shown.</b><br>cTrader does not answer just now. Nothing is lost: press Refresh in a while. You can also add a trade by hand.' : '<b>No closed trade yet.</b><br>Your cTrader trades of the last 90 days appear here once they close. You can also add a trade by hand.') : '<b>Your journal is empty.</b><br>Connect your cTrader account above and your closed trades come in by themselves, or add a trade by hand.'}</div>`;
    } else if (J.v !== 'trades') { $('tj-body').innerHTML = drawPeriods(rows, c); }
    else {
      const grid = J.lay === 'grid', step = grid ? 40 : 150, LIM = J.lim || step, dayNet = new Map(periods(rows, dayKey, c).map((p) => [p.k, p]));
      let html = J.day || J.week ? `<p class="tj-dayon"><button type="button" class="tj-soft" data-tj-all>← ${J.week ? 'All weeks' : 'All days'}</button></p>` : '', day = '', first = true;
      rows.slice(0, LIM).forEach((x) => {
        const d = new Date(x.closedAt), k = dayKey(x.closedAt);
        if (k !== day) { day = k; const dp = dayNet.get(k), dn = dp.net; html += (first ? '' : '</ul>') + `<h2 class="tj-day">${esc(d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }))} <small>${dp.n} trade${dp.n === 1 ? '' : 's'}</small>${dn != null ? `<b class="tj-amt ${tone(dn)}">${money(dn, c, true)}</b>` : ''}</h2><ul class="${grid ? 'tj-cards' : 'tj-list'}">`; first = false; }
        if (grid) { html += card(x, d); return; }
        const note = [x.setup && `<span><b>${esc(x.setup)}</b>${x.plan ? ' · plan ' + esc(x.plan === 'yes' ? 'followed' : x.plan === 'partly' ? 'partly followed' : 'not followed') : ''}</span>`, (x.notes || x.lesson) && `<small>${esc(x.lesson || x.notes)}</small>`].filter(Boolean).join('');
        html += `<li><button type="button" class="tj-row${x.pending ? ' pend' : ''}" data-tj-row="${esc(rid(x))}"><time>${esc(d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</time>
          <span class="tj-sym"><b>${esc(x.symbol)}</b><small><span class="tj-side ${x.side}">${x.side === 'buy' ? 'Buy' : 'Sell'}</span>${x.lots ? esc(x.lots) + (+x.lots === 1 ? ' lot' : ' lots') : ''}${x.src === 'ct' ? ` · ${x.live ? 'Live' : 'Demo'}${x.account ? ' ·' + esc(String(x.account).slice(-4)) : ''}` : ' · by hand'}</small></span>
          <span class="tj-px"><small>${px(x.entry)} → ${px(x.exit)}${rOf(x) == null ? '' : ' · ' + rTxt(rOf(x))}</small></span>
          <span class="tj-note">${note || (x.pending ? '<span class="tj-todo">Add your notes</span>' : '<small>No notes yet</small>')}${x.rating ? `<span class="tj-stars" aria-label="${x.rating} of 5">${stars(x.rating)}</span>` : ''}</span>
          <span class="tj-net tj-amt ${tone(x.net)}">${x.net == null ? '—' : money(x.net, x.ccy, true)}</span></button></li>`;
      });
      html += '</ul>' + (rows.length > LIM ? `<p style="text-align:center;margin-top:14px"><button type="button" class="tj-btn" id="tj-more">Show more (${rows.length - LIM})</button></p>` : '');
      $('tj-body').innerHTML = html;
      const m = $('tj-more'); if (m) m.addEventListener('click', () => { J.lim = LIM + step; drawJournal(); });
      if (grid) lazyMini($('tj-body'));
    }
    const tbl = (title, list, label) => list.length ? `<section><h2>${title}</h2><table><thead><tr><th>${label}</th><th class="n">Trades</th><th class="n">Win rate</th><th class="n">Net</th></tr></thead><tbody>${list.slice(0, 8).map((g) => `<tr><td title="${esc(g.k)}">${esc(g.k)}</td><td class="n">${g.n}</td><td class="n">${g.winRate == null ? '—' : Math.round(g.winRate * 100) + '%'}</td><td class="n tj-amt ${tone(g.net)}">${money(g.net, c, true)}</td></tr>`).join('')}</tbody></table></section>` : '';
    learn(pool, c);
    $('tj-brk').innerHTML = tbl('By setup', S.bySetup, 'Setup') + tbl('By market', S.bySymbol, 'Market') + tbl('By mood', S.byMood, 'Mood');
  }

  // ── the parts of the journal's screens (23 Dec 2026, owner's video: "The same journal")
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  function hideBtn() { const b = $('tj-hidepl'); if (!b) return; const on = D.documentElement.classList.contains('tj-hide'), t = on ? 'Show P&amp;L' : 'Hide P&amp;L'; if (b._t !== t) { b._t = t; b.innerHTML = EYE + t; b.setAttribute('aria-pressed', String(on)); } }
  function spark(v) {
    if (v.length < 2) return '';
    const p = [0, ...v], lo = Math.min(...p), hi = Math.max(...p), y = (n) => (hi > lo ? 92 - (n - lo) / (hi - lo) * 78 : 50).toFixed(1), l = p.map((n, i) => (i ? 'L' : 'M') + (i / (p.length - 1) * 200).toFixed(1) + ' ' + y(n)).join('');
    return `<svg class="tj-amt" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="tj-sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--au-ink, #888)" stop-opacity=".16"/><stop offset="1" stop-color="var(--au-ink, #888)" stop-opacity="0"/></linearGradient></defs><path d="${l}L200 100L0 100Z" fill="url(#tj-sg)"/><path d="${l}" fill="none" stroke="var(--au-ink, #888)" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  }
  const acctTag = (x) => (x.src === 'ct' ? `${x.live ? 'Live' : 'Demo'}${x.account ? ' ·' + esc(String(x.account).slice(-4)) : ''}` : 'By hand');
  const planTxt = (p) => (p === 'yes' ? 'Followed my plan' : p === 'partly' ? 'Partly on plan' : 'Went off plan');
  const score = (n) => { const g = gradeOf(n); return g ? `<span class="tj-sc"><span><span>Your rating</span><span>${n} of 5 · ${g[1]}</span></span><i style="--w: ${n * 20}%"></i></span>` : ''; };
  function card(x, d) {
    const g = gradeOf(x.rating), R = rOf(x), note = x.lesson || x.notes;
    return `<li><button type="button" class="tj-card" data-tj-row="${esc(rid(x))}"><span class="tj-ct">${g ? `<span class="tj-gr" title="Your rating: ${x.rating} of 5">${g[0]}</span>` : ''}<span class="tj-cs"><strong>${esc(x.symbol)}</strong><span class="tj-tag up">${x.side === 'buy' ? 'LONG' : 'SHORT'}</span><span class="tj-tag">${acctTag(x)}</span></span>
      <span class="tj-cp"><b class="tj-amt ${tone(x.net)}">${x.net == null ? '—' : money(x.net, x.ccy, true)}</b><small>${R == null ? (x.lots ? esc(x.lots) + (+x.lots === 1 ? ' lot' : ' lots') : '') : rTxt(R)}</small></span></span>
      <span class="tj-cs"><span class="tj-tag">Closed ${esc(d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</span>${x.setup ? `<span class="tj-tag">${esc(x.setup)}</span>` : ''}${x.plan ? `<span class="tj-tag">${planTxt(x.plan)}</span>` : ''}${(x.tags || []).slice(0, 4).map((t) => `<span class="tj-tag">${esc(t)}</span>`).join('')}</span>
      <span class="tj-mini" data-tj-mini="${esc(rid(x))}"><em>${mktOf(x.symbol) ? '' : 'No candles here for ' + esc(x.symbol)}</em></span>
      ${note ? `<span class="tj-cn1">${esc(note)}</span>` : noted(x) ? '' : '<span class="tj-todo">Add your notes</span>'}${score(x.rating)}</button></li>`;
  }
  function drawPeriods(rows, c) {
    const wk = J.v === 'weekly', L = periods(rows, wk ? weekKey : dayKey, c), day = (k, o) => new Date(k + 'T12:00:00').toLocaleDateString('en-GB', o);
    const bar = (v, mx, label, title) => `<span title="${esc(title)}"><i style="--h: ${v == null || !mx ? 0 : Math.max(6, Math.round(Math.abs(v) / mx * 100))}%"${v < 0 ? ' class="dn"' : ''}></i>${label}</span>`;
    const LIM = J.plim || 60;
    return '<div class="tj-pds">' + L.slice(0, LIM).map((p) => {
      let bars;
      if (wk) { const by = new Map(periods(p.rows, dayKey, c).map((q) => [q.k, q])), ds = [0, 1, 2, 3, 4, 5, 6].map((i) => { const t = new Date(p.k + 'T12:00:00'); t.setDate(t.getDate() + i); return dayKey(t); }).filter((k, i) => i < 5 || by.has(k)), mx = Math.max(...ds.map((k) => Math.abs((by.get(k) || {}).net || 0)));
        bars = ds.map((k) => bar((by.get(k) || {}).net, mx, day(k, { weekday: 'short' }), by.has(k) ? `${by.get(k).n} trades` : 'No trade')).join('');
      } else { const v = p.rows.filter((x) => x.net != null && (x.ccy || '') === (c || '')).slice(0, 12).reverse(), mx = Math.max(0, ...v.map((x) => Math.abs(+x.net))); bars = v.map((x) => bar(+x.net, mx, '', x.symbol)).join(''); }
      const end = new Date(p.k + 'T12:00:00'); end.setDate(end.getDate() + 6);
      return `<button type="button" class="tj-pd" data-tj-p="${p.k}"><span>${wk ? `${esc(day(p.k, { day: 'numeric', month: 'short' }))} to ${esc(end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}` : esc(day(p.k, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span>
        <b class="tj-amt ${tone(p.net)}">${p.net == null ? '—' : money(p.net, c, true)}</b><span class="tj-bars tj-amt" aria-hidden="true">${bars}</span>
        <small>${p.n} trade${p.n === 1 ? '' : 's'} · ${p.wins}W / ${p.losses}L${p.best != null && p.n > 1 ? ` · best <span class="tj-amt">${money(p.best, c, true)}</span>` : ''}${p.counted < p.n ? ` · ${p.n - p.counted} not counted` : ''}</small></button>`;
    }).join('') + '</div>' + (L.length > LIM ? `<p class="tj-msg">The newest ${LIM} ${wk ? 'weeks' : 'days'} are shown.</p>` : '');
  }

  // ── candles around a trade's close (the site's own feed). The entry is a price line, not a point in time
  const TFS = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }, CAND = new Map();
  function candles(x, tf, back, fwd) {
    const m = mktOf(x.symbol), t = Date.parse(x.closedAt) / 1000, w = TFS[tf]; if (!m || !isFinite(t) || !w) return Promise.resolve(null);
    const g = w * 8, to = Math.ceil((t + fwd * w) / g) * g, from = to - (back + fwd) * w, u = `/md/bars?sym=${m}&tf=${tf}&from=${from}&to=${to}`;   // on a grid, so trades close together share one answer
    if (!CAND.has(u)) CAND.set(u, fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((j) => (Array.isArray(j.bars) ? j.bars : [])).catch((e) => { CAND.delete(u); throw e; }));
    return CAND.get(u);
  }
  // the frame that shows the entry too: one held for days is read on slower candles
  // a window over a weekend holds few candles: read further back, then keep the last ones
  async function around(x, tf, back, fwd) {
    const b = await candles(x, tf, back, fwd); if (!b || !b.length || TFS[tf] > 14400 || b.length >= (back + fwd) * .6) return b;
    return (await candles(x, tf, back + Math.ceil(2.2 * 86400 / TFS[tf]), fwd)).slice(-(back + fwd));
  }
  async function fitting(x, back, fwd) {
    const e = x.entry == null ? NaN : +x.entry; let b = null, tf = '15m';
    for (tf of ['15m', '1h', '4h']) { b = await around(x, tf, back, fwd); if (!b || !b.length || !isFinite(e) || (e >= Math.min(...b.map((k) => k.low)) && e <= Math.max(...b.map((k) => k.high)))) break; }
    return { b, tf };
  }
  const dps = (x) => { const n = (v) => ((String(v ?? '').split('.')[1] || '').length); return Math.min(5, Math.max(n(x.entry), n(x.exit), 1)); };
  function chart(x, b, W, H, big) {
    const pr = big ? 66 : 6, pb = big ? 24 : 6, pt = big ? 10 : 8, lv = [['Entry', x.entry, ''], ['Exit', x.exit, 'x'], ...(big && x.stop ? [['Stop', x.stop, 's']] : [])].filter((l) => l[1] != null && isFinite(+l[1]) && +l[1] > 0);
    let lo = Math.min(...b.map((k) => k.low)), hi = Math.max(...b.map((k) => k.high)); const sp = hi - lo || 1;
    for (const l of lv) { const v = +l[1]; if (v > lo - sp * 1.5 && v < hi + sp * 1.5) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
    const n = b.length, cw = (W - pr) / n, X = (i) => (i + .5) * cw, Y = (v) => pt + (hi - v) / (hi - lo || 1) * (H - pt - pb), f = (v) => v.toFixed(1), bw = Math.max(1, Math.min(cw * .62, 11)), d = dps(x); let s = '';
    if (big) for (let i = 0; i < 5; i++) { const v = lo + (hi - lo) * (i + .5) / 5, y = Y(v); s += `<line class="gr" x1="0" x2="${W - pr}" y1="${f(y)}" y2="${f(y)}"/><text x="${W - pr + 8}" y="${f(y + 4)}">${v.toFixed(d)}</text>`; }
    if (big) { const st = Math.max(1, Math.round(n / Math.max(3, Math.floor(W / 130)))); for (let i = Math.floor(st / 2); i < n; i += st) { const t = new Date(b[i].time * 1000), long = b[n - 1].time - b[0].time > 3 * 86400; s += `<text text-anchor="middle" x="${f(X(i))}" y="${H - 6}">${esc(long ? t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</text>`; } }
    b.forEach((k, i) => { const c = k.close >= k.open ? 'u' : 'd', y1 = Y(Math.max(k.open, k.close)), y2 = Y(Math.min(k.open, k.close)); s += `<g class="${c}"><line x1="${f(X(i))}" x2="${f(X(i))}" y1="${f(Y(k.high))}" y2="${f(Y(k.low))}"/><rect stroke="none" x="${f(X(i) - bw / 2)}" y="${f(y1)}" width="${f(bw)}" height="${f(Math.max(1, y2 - y1))}"/></g>`; });
    let last = -99, lx = 6, ly = -99; for (const l of lv.sort((p, q) => q[1] - p[1])) { const v = +l[1]; if (v < lo || v > hi) continue; const y = Y(v); s += `<line class="ln ${l[2]}" x1="0" x2="${W - pr}" y1="${f(y)}" y2="${f(y)}"/>`;
      if (big) { const ty = Math.max(y, last + 19); last = ty; s += `<rect class="tg" x="${W - pr + 2}" y="${f(ty - 9)}" width="${pr - 4}" height="18" rx="5"/><text x="${W - pr + 7}" y="${f(ty + 4)}">${v.toFixed(d)}</text><text x="${lx = y - ly < 14 ? lx + 40 : 6}" y="${f(y - 5)}">${l[0]}</text>`; ly = y; } }
    const t = Date.parse(x.closedAt) / 1000; let at = -1; for (let i = 0; i < n; i++) if (b[i].time <= t) at = i; if (at >= 0 && +x.exit >= lo && +x.exit <= hi && +x.exit > 0) s += `<circle class="dot" cx="${f(X(at))}" cy="${f(Y(+x.exit))}" r="${big ? 5 : 4}"/>`;
    return `<svg class="tj-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(x.symbol)} candles around the close of this trade">${s}</svg>`;
  }
  let io = null;
  function lazyMini(box) {
    if (io) io.disconnect(); const by = new Map(rowsNow().map((x) => [rid(x), x]));
    const load = async (el) => { const x = by.get(el.dataset.tjMini); if (!x || !mktOf(x.symbol)) return;
      try { const r = await fitting(x, 56, 8); if (!el.isConnected) return; if (!r.b || r.b.length < 5) { el.innerHTML = '<em>No candles for this time</em>'; return; } el.innerHTML = chart(x, r.b, Math.max(200, el.clientWidth), el.clientHeight || 150, false); }
      catch (e) { if (el.isConnected) el.innerHTML = '<em>Candles did not load</em>'; } };
    const els = [...box.querySelectorAll('[data-tj-mini]')]; if (typeof IntersectionObserver !== 'function') return;
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } }), { rootMargin: '250px' }); els.forEach((e) => io.observe(e));
  }

  // ── one trade's page. The browser's Back closes it
  let pushed = false;
  const idOf = (x) => x.key || x.id;
  function openTrade(x) { J.from = rid(x); J.open = idOf(x); J.tab = 'stats'; J.tf = ''; try { history.pushState({ tj: 1 }, ''); pushed = true; } catch (e) { pushed = false; } drawJournal(); if (root.mxInk) root.mxInk.wipe(); const p = $('tj-page'), b = $('tj-back'); if (p.scrollIntoView) p.scrollIntoView({ block: 'start' }); if (b) b.focus({ preventScroll: true }); }
  function closeTrade() { if (!J.open) return; J.open = ''; pushed = false; drawJournal(); if (root.mxInk) root.mxInk.wipe(); const c = [...D.querySelectorAll('#tj-body [data-tj-row]')].find((e) => e.dataset.tjRow === J.from); if (c) { c.scrollIntoView({ block: 'center' }); c.focus({ preventScroll: true }); } }
  root.addEventListener('popstate', () => { if (J.open) closeTrade(); });
  function pageEvents(p) {
    p.addEventListener('click', (e) => {
      if (e.target.closest('#tj-back')) { if (pushed) history.back(); else closeTrade(); return; }
      const x = rowsNow().find((y) => idOf(y) === J.open), t = e.target.closest('[data-tab]'), f = e.target.closest('[data-tf]'); if (!x) return;
      if (e.target.closest('[data-tj-edit]')) edit(x); else if (t) { J.tab = t.dataset.tab; drawPage(); const b = p.querySelector(`[data-tab="${J.tab}"]`); if (b) b.focus(); } else if (f) { J.tf = f.dataset.tf; bigChart(x); }
    });
    let rz = 0; root.addEventListener('resize', () => { if (!J.open) return; clearTimeout(rz); rz = setTimeout(() => { const x = rowsNow().find((y) => idOf(y) === J.open), b = $('tj-big'); if (x && b && b._w !== b.clientWidth) bigChart(x); }, 200); });
  }
  function drawPage() {
    const p = $('tj-page'), m = $('tj-main'), x = J.open ? rowsNow().find((y) => idOf(y) === J.open) : null;
    if (J.open && !x) J.open = '';
    p.hidden = !x; m.hidden = !!x; if (!x) { p.innerHTML = ''; p._h = ''; return; }
    const R = rOf(x), g = gradeOf(x.rating), risk = riskOf(x), d = new Date(x.closedAt), mv = x.entry != null && x.exit != null ? (x.side === 'sell' ? -1 : 1) * (x.exit - x.entry) : null, m1 = (v, sg = true) => (v == null ? '—' : money(v, x.ccy, sg));
    const kv = (k, v, c = '') => `<div><dt>${k}</dt><dd class="${c}">${v}</dd></div>`, sec = (k, h) => (h ? `<div class="tj-sect"><span class="tj-lab">${k}</span>${h}</div>` : ''), tags = (a) => `<span class="tj-cs">${a.map((t) => `<span class="tj-tag">${esc(t)}</span>`).join('')}</span>`, H = onLive ? 'h2' : 'h1';
    const body = J.tab === 'stats' ? `${score(x.rating)}<dl class="tj-kv"${x.rating ? ' style="margin-top:18px"' : ''}>${kv('Net P&amp;L', m1(x.net), 'tj-amt ' + tone(x.net))}${x.costs != null ? kv('Commission and swap', m1(x.costs), 'tj-amt') : ''}${x.gross != null && x.src === 'ct' ? kv('Gross P&amp;L', m1(x.gross), 'tj-amt') : ''}${mv == null ? '' : kv('Price move', (mv > 0 ? '+' : mv < 0 ? '−' : '') + Math.abs(mv).toFixed(dps(x)))}${risk == null ? '' : kv('Risk to your stop', m1(-risk, false), 'tj-amt')}${kv('Result in R', R == null ? 'add your stop' : rTxt(R))}${x.parts > 1 ? kv('Closed in', x.parts + ' parts') : ''}</dl>
        ${sec('Setup', x.setup ? tags([x.setup]) : '')}${sec('Plan', x.plan ? tags([planTxt(x.plan)]) : '')}${sec('Mood', x.mood ? tags([x.mood[0].toUpperCase() + x.mood.slice(1)]) : '')}${sec('Tags', x.tags && x.tags.length ? tags(x.tags) : '')}`
      : noted(x) ? `${sec('Lesson', x.lesson ? `<p class="tj-txt">${esc(x.lesson)}</p>` : '')}${sec('Notes', x.notes ? `<p class="tj-txt">${esc(x.notes)}</p>` : '')}${x.lesson || x.notes ? '' : '<p class="tj-txt">No written notes yet.</p>'}` : '<p class="tj-txt">No notes yet. What did the market show, and did you follow your plan?</p><p style="margin:14px 0 0"><button type="button" class="tj-btn pri" data-tj-edit>Write your notes</button></p>';
    const h = `<article class="tj-pg" aria-labelledby="tj-pt"><div class="tj-ptop"><button type="button" class="tj-soft" id="tj-back">← Journal</button><${H} id="tj-pt">${esc(x.symbol)}</${H}>${g ? `<span class="tj-gr" title="Your rating: ${x.rating} of 5">${g[0]}</span>` : ''}<span class="tj-tag up">${x.side === 'buy' ? 'LONG' : 'SHORT'}</span><span class="tj-tag">${acctTag(x)}</span><span class="sp"></span><button type="button" class="tj-btn${noted(x) ? '' : ' pri'}" data-tj-edit>${noted(x) ? 'Edit' : 'Add notes'}</button></div>
      <div class="tj-box"><div class="tj-sum"><p>Closed ${esc(d.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}<b>${x.setup ? esc(x.setup) : 'No setup written'}</b></p><b class="tj-amt ${tone(x.net)}">${m1(x.net)}</b></div>
        <dl class="tj-facts"><div><dt class="tj-lab">Entry</dt><dd>${px(x.entry)}</dd></div><div><dt class="tj-lab">Exit</dt><dd>${px(x.exit)}</dd></div><div><dt class="tj-lab">Size</dt><dd>${x.lots ? esc(x.lots) + (+x.lots === 1 ? ' lot' : ' lots') : '—'}</dd></div><div><dt class="tj-lab">Result</dt><dd>${R == null ? '—' : rTxt(R)}</dd></div></dl></div>
      <div class="tj-two"><section class="tj-box" aria-label="About this trade"><div class="tj-tabs"><button type="button" data-tab="stats"${J.tab === 'stats' ? ' aria-current="true"' : ''}>Stats</button><button type="button" data-tab="notes"${J.tab === 'notes' ? ' aria-current="true"' : ''}>Notes</button></div><div id="tj-tp">${body}</div></section>
      <section class="tj-box" aria-label="Price action"><div class="tj-ch"><h3>Price action</h3>${mktOf(x.symbol) ? `<div class="tj-seg" role="group" aria-label="Candle size">${Object.keys(TFS).map((t) => `<button type="button" data-tf="${t}">${t === '1d' ? 'D' : t}</button>`).join('')}</div>${onLive ? '' : `<a class="tj-soft" href="/pro?s=${mktOf(x.symbol)}">Open in X Charts</a>`}` : ''}</div><div class="tj-big" id="tj-big"><em></em></div><p class="tj-cap" id="tj-cap"></p></section></div><section class="tj-box tj-ex" id="tj-ex" aria-label="Exit lab" hidden></section></article>`;
    if (p._h === h) return;
    const keep = p._h && $('tj-big') && p._id === J.open ? $('tj-big') : null; p._h = h; p._id = J.open; p.innerHTML = h;
    if (keep && keep._e === x.entry + '|' + x.exit + '|' + x.stop) { const cap = keep._cap; $('tj-big').replaceWith(keep); $('tj-cap').textContent = cap || ''; tfPress(); } else bigChart(x);
    exitLab(x);
  }
  const tfPress = () => D.querySelectorAll('#tj-page [data-tf]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tf === J.tf)));
  let bigN = 0;
  async function bigChart(x) {
    const el = $('tj-big'), cap = $('tj-cap'), me = ++bigN; if (!el) return; tfPress(); el._e = x.entry + '|' + x.exit + '|' + x.stop;
    if (!mktOf(x.symbol)) { el.innerHTML = `<em>There are no candles here for ${esc(x.symbol)}.</em>`; return; }
    if (!el.querySelector('svg')) el.innerHTML = '<em>Loading candles…</em>';
    const back = el.clientWidth < 560 ? 56 : 104, fwd = 16;
    try {
      let b; if (J.tf) b = await around(x, J.tf, back, fwd); else { const r = await fitting(x, back, fwd); b = r.b; if (me === bigN) J.tf = r.tf; }
      if (me !== bigN || !el.isConnected) return; tfPress();
      if (!b || b.length < 3) { el.innerHTML = '<em>No candles for this time.</em>'; return; }
      el._w = el.clientWidth; const W = Math.max(260, el.clientWidth), H = el.clientHeight || 420, base = `The dot is where the trade closed. Candles: ${J.tf === '1d' ? 'daily' : J.tf}, OANDA, so a price can differ a little from your broker's.`; el.innerHTML = chart(x, b, W, H, true); const say = (t) => { const c = $('tj-cap'); el._cap = t; if (c) c.textContent = t; }; say(base);
      el.onpointermove = (e) => { const r = el.getBoundingClientRect(), k = b[Math.floor((e.clientX - r.left) / ((W - 66) / b.length))]; if (!k) { say(base); return; } const dp = dps(x); say(`${new Date(k.time * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}  O ${k.open.toFixed(dp)}  H ${k.high.toFixed(dp)}  L ${k.low.toFixed(dp)}  C ${k.close.toFixed(dp)}`); };
      el.onpointerleave = () => say(base);
    } catch (e) { if (me === bigN && el.isConnected) { el.innerHTML = '<em>The candles did not load. Pick a candle size to try again.</em>'; cap.textContent = ''; } }
  }

  // ── the exit lab (24 Dec 2026; sums in assets/trade-lab.js): the same entry and first stop, closed ten other ways on the candles that followed
  const XL = new Map();
  const canExit = (x) => !!(x.openedAt && mktOf(x.symbol) && rOf(x) != null && Date.parse(x.closedAt) >= Date.parse(x.openedAt));
  function exitsOf(x) {
    const L = root.TradeLab, t = Math.floor(Date.parse(x.openedAt) / 1000), s = L.span(t, Date.parse(x.closedAt) / 1000), step = s.tf === '1m' ? 60 : 300, from = Math.ceil((t + 1) / step) * step, to = Math.min(Math.ceil(s.to / step) * step, Math.floor(Date.now() / 60000) * 60);
    const u = `/md/bars?sym=${mktOf(x.symbol)}&tf=${s.tf}&from=${from}&to=${to}`, k = u + [x.entry, x.exit, x.stop, x.side].join('|');
    if (!XL.has(k)) XL.set(k, fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((j) => L.exits({ side: x.side, entry: x.entry, stop: x.stop, exit: x.exit, t: from }, j.bars || [])).catch((e) => { XL.delete(k); throw e; }));
    return XL.get(k);
  }
  function exitRows(rows, note) {
    const lo = Math.min(0, ...rows.map((r) => r.R)), hi = Math.max(0, ...rows.map((r) => r.R)), sp = hi - lo || 1, best = Math.max(...rows.map((r) => r.R));
    return rows.map((r) => `<div class="tj-xr${r.k === 'mine' ? ' tj-mine' : ''}"><span>${esc(r.name)}${r.open ? ' *' : ''}</span><i aria-hidden="true" style="--l:${((Math.min(0, r.R) - lo) / sp * 100).toFixed(1)}%;--w:${(Math.abs(r.R) / sp * 100).toFixed(1)}%;--c:var(${r.R < 0 ? '--sell' : '--buy'})"></i><b class="${tone(r.R)}">${rTxt(r.R).replace(' R', 'R')}</b></div>`).join('') + (rows.some((r) => r.open) ? '<p>* still open at the last candle, counted at its price.</p>' : '') + note(rows.filter((r) => r.R === best));
  }
  async function exitLab(x) {
    const el = $('tj-ex'); if (!el || !root.TradeLab) return; el.hidden = false; const head = '<h3>Exit lab: the same trade, closed another way</h3>', put = (h) => { if (el.isConnected) el.innerHTML = head + h; };
    if (!canExit(x)) { put(`<p>${rOf(x) == null ? 'Write the stop you started with in the notes of this trade, and its other exits show here.' : x.openedAt ? 'There are no candles here for this market.' : 'The opening time of this trade is not known, so its other exits cannot be worked out.'}</p>`); return; }
    if (!el._x) put('<p>Replaying the candles…</p>'); el._x = 1;
    try { const r = await exitsOf(x); put(r ? exitRows(r, (b) => `<p>Best here: ${esc(b[0].name.toLowerCase())}. One trade proves nothing: the Journal's first page has the same table over many of your trades. In R, before costs; inside one candle the stop counts first.</p>`) : '<p>There are too few candles after this entry.</p>'); }
    catch (e) { put('<p>The candles did not load. Open the trade again to retry.</p>'); }
  }
  // ── what the journal shows about its owner: the best setup, what habits cost, is this losing run normal, and the exits over many trades
  let XA = null, xaBusy = false;
  function learn(pool, c) {
    const el = $('tj-learn'), L = root.TradeLab; if (!el || !L) return;
    const T = pool.filter((x) => x.net != null && isFinite(+x.net) && (x.ccy || '') === (c || '')).map((x) => ({ ...x, R: rOf(x) })), l = L.lessons(T); if (!l) { if (el._h) { el._h = ''; el.innerHTML = ''; } return; }
    const m = (v) => `<span class="tj-amt ${tone(v)}">${money(r2(v), c, true)}</span>`, tr = (n) => n + (n === 1 ? ' trade' : ' trades'), s = L.streak(T.sort((a, b) => (a.closedAt < b.closedAt ? -1 : 1)).map((x) => +x.net));
    const b = l.best, can = pool.filter(canExit).slice(0, 20);
    const h = `<section><h2>Your best setup</h2>${b ? `<p><b>${esc(b.name)}</b> pays most: ${m(b.each)} a trade over ${tr(b.n)}${b.win == null ? '' : `, ${Math.round(b.win * 100)}% won`}${b.R == null ? '' : `, ${rTxt(b.R).replace(' R', 'R')} on average`}.${b.n < 30 ? ' Under 30 trades this can still be luck.' : ''}</p>` : l.near ? `<p>Too early to say. ${esc(l.near.name)} has ${tr(l.near.n)}; ${l.min} of one setup are needed.</p>` : S0(T)}${l.worst ? `<p><b>${esc(l.worst.name)}</b> costs you: ${m(l.worst.each)} a trade over ${tr(l.worst.n)}.</p>` : ''}
      <h2 style="margin-top:16px">Is this losing run normal?</h2><p>${esc(L.streakLine(s, (v) => money(r2(v), c)))}</p></section>
      <section><h2>What each mistake cost</h2>${l.costly.length ? `<ul>${l.costly.slice(0, 5).map((k) => `<li><span>${esc(k.name)}</span><b>${m(k.net)}</b><small>${tr(k.n)}, ${m(k.each)} each${k.rest == null ? '' : `; your other trades made ${m(k.rest)} each`}</small></li>`).join('')}</ul>${l.costly.length > 1 ? '<p style="margin-top:8px">One trade can be in more than one line, so do not add them up.</p>' : ''}` : '<p>No habit has cost you money so far, on what is written down. Mark the plan and the mood on each trade: a habit shows from three trades on.</p>'}</section>
      <section><h2>Would another exit have paid more?</h2>${XA ? exitRows(XA.rows, (q) => `<p>Average a trade over ${tr(XA.n)}, before costs. ${q[0].k === 'mine' ? 'Your own exits did best.' : `Best: ${esc(q[0].name.toLowerCase())}.`} ${XA.n < 30 ? 'Too few trades to change your plan on.' : ''}</p>`) : can.length ? `<p>Your entries and stops, closed ten other ways on the candles that followed.</p><p><button type="button" class="tj-btn" id="tj-xa"${xaBusy ? ' disabled' : ''}>${xaBusy ? 'Replaying…' : `Check my last ${tr(can.length)}`}</button></p>` : '<p>Write the stop you started with on a trade, and its other exits can be replayed here.</p>'}</section>`;
    if (el._h === h) return; el._h = h; el.innerHTML = h;
    const go = $('tj-xa'); if (go) go.addEventListener('click', async () => { xaBusy = true; go.disabled = true; go.textContent = 'Replaying…'; const out = []; for (let i = 0; i < can.length; i += 4) out.push(...await Promise.all(can.slice(i, i + 4).map((x) => exitsOf(x).catch(() => null)))); xaBusy = false; XA = L.average(out); if (XA) drawJournal(); else { go.disabled = false; go.textContent = 'The candles did not load. Try again'; } });
  }
  const S0 = () => '<p>Write the setup on your trades (the name you give the idea) and the best one shows here.</p>';

  function leftOut(S) {
    return [S.other ? `${S.other} trade${S.other === 1 ? '' : 's'} not counted above: ${S.other === 1 ? 'its result is' : 'their results are'} in another currency or ${S.other === 1 ? 'has' : 'have'} none set.` : '',
      S.open ? `${S.open} trade${S.open === 1 ? ' has' : 's have'} no result yet.` : ''].filter(Boolean).join(' ');
  }

  // ── what costs you money (24 Dec 2026, assets/tj-more.js): the losing groups of the trades shown, dearest first
  function drawCosts(pool, ccy) {
    const box = $('tj-cost'), C = root.tjMore && root.tjMore.costs(pool, ccy); if (!box) return;
    box.hidden = !C || C.n < 5; if (box.hidden) { box.innerHTML = ''; return; }
    const L = C.losing.filter((g) => g.dim !== 'Plan' && g.dim !== 'Mood'), show = J.costAll ? L.slice(0, 40) : L.slice(0, 5), top = Math.max(1e-9, ...show.map((g) => Math.abs(g.net)));
    box.innerHTML = `<h2 id="tj-cost-t">What costs you money</h2><p class="tj-cost-s">${L.length ? `Groups of your ${C.n} counted trades that lost in total, the dearest first; groups under ${root.tjMore.FEW} trades come last. One trade can stand in several.` : `No group of your ${C.n} counted trades lost money in total.`}</p>
      ${show.length ? `<ul>${show.map((g) => `<li><span class="tj-cd">${g.dim}</span><b>${esc(g.k)}</b><span class="tj-cb tj-amt" aria-hidden="true"><i style="--w: ${Math.max(3, Math.round(Math.abs(g.net) / top * 100))}%"></i></span><strong class="tj-amt">${money(g.net, ccy, true)}</strong><small>${g.n} trade${g.n === 1 ? '' : 's'} · ${g.wins}W / ${g.losses}L · <span class="tj-amt">${money(g.exp, ccy, true)}</span> each${g.few ? ' · too few to judge' : ''}</small></li>`).join('')}</ul>` : ''}
      ${L.length > 5 ? `<button type="button" class="tj-soft" data-cost aria-expanded="${!!J.costAll}">${J.costAll ? 'Show the top 5' : `Show all ${Math.min(40, L.length)}`}</button>` : ''}
      <p class="tj-cost-s">What happened, not a rule for next time: a group can lose by chance, most of all a small one.</p><div class="tj-coach" id="tj-coach"></div>`;
    drawCoach(pool, ccy, C);
  }
  // ── this week's word from the coach (25 Dec 2026): the page picks the costliest habit and works out its figures; the AI only puts them in words
  // (api/ai-tools.js `habit`). It gets group names, counts and shares of the losses: no money amount, balance, account, price or note.
  const weekOf = (t) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toLocaleDateString('en-CA'); };
  function coachFacts(pool, ccy, C) {
    const R = pool.filter((x) => x && x.net != null && Number.isFinite(+x.net) && (x.ccy || '') === (ccy || '')), lost = R.reduce((a, x) => a + Math.max(0, -x.net), 0), big = C.losing.filter((g) => !g.few), mine = big.filter((g) => ['Mistake', 'Plan', 'Mood'].includes(g.dim) && g.k !== 'Followed my plan'), top = mine[0] || big[0]; if (!top || !lost) return null;
    const f = (g) => ({ kind: g.dim, name: g.k, n: g.n, wins: g.wins, share: Math.round(100 * g.lost / lost) }), W = R.filter((x) => Date.now() - Date.parse(x.closedAt) < 7 * 864e5);
    return { trades: C.n, top: f(top), others: big.filter((g) => g !== top).slice(0, 3).map(f), week: { n: W.length, wins: W.filter((x) => +x.net > 0).length } };
  }
  let AI_OK = null;
  function drawCoach(pool, ccy, C) {
    const box = $('tj-coach'); if (!box) return;
    if (AI_OK === null) { AI_OK = false; Promise.resolve(root.MX_ME || fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => j && j.account)).then((a) => { AI_OK = !!a && (['owner', 'fred', 'macro'].includes(a.u) || !!(a.perms && a.perms.ai === true)); if (AI_OK) { const c = $('tj-coach'); if (c) drawCoach(pool, ccy, C); } }).catch(() => {}); }
    const facts = AI_OK && coachFacts(pool, ccy, C); if (!facts) { box.innerHTML = ''; return; }
    const key = 'ms-tj-coach', id = weekOf(Date.now()) + JSON.stringify(facts.top); let kept = null; try { kept = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    const has = kept && kept.id === id && typeof kept.text === 'string';
    box.innerHTML = `<h3>Your coach this week</h3>${has ? `<p>${esc(kept.text)}</p>` : `<p class="tj-cost-s">A few sentences on your costliest habit. It sends the names of these groups, how many trades and wins each had, and their share of your losses to the site's own AI. No money amounts, balances or notes.</p>`}<button type="button" class="tj-soft">${has ? 'Say it again' : 'Ask the coach'}</button><p class="tj-cost-s" role="status"></p>`;
    const b = box.querySelector('button'), st = box.querySelector('[role=status]');
    b.addEventListener('click', async () => { b.disabled = true; st.textContent = 'Reading the groups…';
      try { const r = await fetch('/api/ai-tools', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ do: 'habit', facts }), signal: AbortSignal.timeout(60000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The coach could not answer just now.');
        try { localStorage.setItem(key, JSON.stringify({ id, text: j.text })); } catch (e) {} if ($('tj-coach') === box) { drawCoach(pool, ccy, C); if (!has) box.querySelector('p').textContent = j.text; box.querySelector('button').focus(); } }
      catch (e) { b.disabled = false; st.textContent = e.name === 'TimeoutError' ? 'That took too long. Try again.' : e.message; } });
  }

  // ── a broker's history file (24 Dec 2026): read here on the device, shown first, saved only when the member says so
  function importFile() {
    const T = root.tjMore, d = dlg(); if (!T) return;
    const own = (BAL.data && BAL.data.accounts && (BAL.data.accounts.find((a) => a.currency) || {}).currency) || ((J.entries || []).find((e) => e.ccy) || {}).ccy || 'USD';
    let rows = null, tbl = null, res = null, map = null, st = { zone: '', dmy: null, ccy: '' }, name = '';
    d._keep && d._keep.reset && d._keep.reset();
    d.innerHTML = `<div class="tj-im"><div class="tj-dh"><div><h2 id="tj-dt">Import a broker's history</h2><p>MetaTrader, cTrader or any broker that exports closed trades as CSV, Excel or HTML. The file is read on this device and is not uploaded; only the trades you confirm are saved in your journal.</p></div><button type="button" class="tj-x" id="ti-x" aria-label="Close">×</button></div>
      <label class="tj-drop" id="ti-drop"><input type="file" id="ti-f" accept=".csv,.txt,.tsv,.xlsx,.htm,.html,text/csv,text/html"><b>Choose a file</b><span>or drop it here</span></label>
      <div id="ti-b" aria-live="polite"></div><p class="tj-ferr" id="ti-e" role="alert"></p>
      <div class="tj-foot"><span class="sp"></span><button type="button" class="tj-btn" id="ti-c">Cancel</button><button type="button" class="tj-btn pri" id="ti-go" disabled>Import</button></div></div>`;
    const err = (t) => { $('ti-e').textContent = t || ''; }, close = () => d.close(), go = $('ti-go');
    const pick = (id, label, opts, cur) => `<label class="tj-f"><span>${label}</span><select class="tj-in" id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    function draw() {
      const cols = tbl.header.map((h, i) => [i, h || 'Column ' + (i + 1)]), opt = { map, dmy: st.dmy, ccy: st.ccy || null, zone: st.zone === '' ? 'local' : st.zone };
      res = T.trades(rows, tbl, opt); const F = T.fresh(res.trades, rowsNow()); res.list = F.list;
      const n = F.list.length, L = res.trades, miss = [res.skipped.notTrades && `${res.skipped.notTrades} rows that are not closed trades (deposits, pending orders)`, res.skipped.unread && `${res.skipped.unread} rows that could not be read`, F.dup.before && `${F.dup.before} imported before`, F.dup.linked && `${F.dup.linked} already here from cTrader`].filter(Boolean);
      const need = ['symbol', 'side', 'closed'].filter((k) => map[k] == null).map((k) => T.FIELDS.find((f) => f[0] === k)[1]);
      const ccy = st.ccy || res.ccy || own; F.list.forEach((t) => { if (!t.ccy) t.ccy = ccy; });
      $('ti-b').innerHTML = `<p class="tj-im-n"><b>${n} new trade${n === 1 ? '' : 's'}</b> in ${esc(name)}${L.length ? `, ${esc(shortDay(dayKey(L[L.length - 1].closedAt)))} to ${esc(shortDay(dayKey(L[0].closedAt)))} ${esc(dayKey(L[0].closedAt).slice(0, 4))}` : ''}.${miss.length ? ` Left out: ${esc(miss.join('; '))}.` : ''}</p>
        <div class="tj-grid">${res.zoneKnown ? '' : pick('ti-z', 'Times in the file are', [['local', 'My local time'], ['ny7', 'MetaTrader server time (most brokers)'], ['0', 'UTC'], ['60', 'UTC+1'], ['120', 'UTC+2'], ['180', 'UTC+3'], ['-300', 'UTC-5']], st.zone || 'local')}
        ${res.dmy == null ? pick('ti-d', 'Dates are written', [['1', 'Day / month / year'], ['0', 'Month / day / year']], st.dmy === false ? '0' : '1') : ''}
        ${res.ccy && !st.ccy ? '' : `<label class="tj-f"><span>Account currency</span><input class="tj-in" id="ti-y" maxlength="3" value="${esc(ccy)}" autocapitalize="characters"></label>`}</div>
        ${res.dmy == null ? '<p class="tj-ferr">The dates can be read two ways. Check the order above before importing.</p>' : ''}
        <details class="tj-im-c"${tbl.sure && !need.length ? '' : ' open'}><summary>Which column is which</summary><div class="tj-grid">${T.FIELDS.map(([k, t]) => pick('ti-m-' + k, t, [['', 'Not in the file']].concat(cols), map[k] == null ? '' : map[k])).join('')}</div></details>
        ${n ? `<div class="tj-im-t"><table><thead><tr><th>Closed (your time)</th><th>Market</th><th>Side</th><th class="n">Lots</th><th class="n">Entry</th><th class="n">Exit</th><th class="n">Result</th></tr></thead><tbody>${F.list.slice(0, 6).map((t) => `<tr><td>${esc(new Date(t.closedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }))}</td><td>${esc(t.symbol)}</td><td>${t.side === 'buy' ? 'Buy' : 'Sell'}</td><td class="n">${px(t.lots)}</td><td class="n">${px(t.entry)}</td><td class="n">${px(t.exit)}</td><td class="n">${t.net == null ? '—' : money(t.net, t.ccy, true)}</td></tr>`).join('')}</tbody></table></div>${n > 6 ? `<p class="tj-im-n">and ${n - 6} more. Check these six against your broker first.</p>` : ''}` : ''}`;
      err(need.length ? 'Choose the column for: ' + need.join(', ') + '.' : !n && !L.length ? 'No closed trade was found in this file.' : ''); go.disabled = !n || need.length > 0; go.textContent = n ? `Import ${n} trade${n === 1 ? '' : 's'}` : 'Import';
      const on = (id, f) => { const e = $(id); if (e) e.addEventListener('change', () => { f(e.value); const o = $('ti-b').querySelector('details').open; draw(); $('ti-b').querySelector('details').open = o; const b = $(id); if (b) b.focus(); }); };
      on('ti-z', (v) => { st.zone = v; }); on('ti-d', (v) => { st.dmy = v === '1'; }); on('ti-y', (v) => { st.ccy = /^[A-Za-z]{3}$/.test(v.trim()) ? v.trim().toUpperCase() : ''; });
      T.FIELDS.forEach(([k]) => on('ti-m-' + k, (v) => { if (v === '') delete map[k]; else map[k] = +v; }));
    }
    async function take(file) {
      if (!file) return; err(''); go.disabled = true; name = file.name; $('ti-b').innerHTML = '<p class="tj-im-n">Reading the file…</p>';
      try { rows = await T.readFile(file); tbl = T.findTable(rows); if (!tbl) throw new Error('No table of closed trades was found in this file.'); map = { ...tbl.map }; st = { zone: /metatrader|trade history report|statement/i.test(rows.slice(0, 12).map((r) => r.join(' ')).join(' ') + name) || tbl.header.some((h) => /^s ?\/ ?l$/i.test(h)) ? 'ny7' : '', dmy: null, ccy: '' }; draw(); }
      catch (e) { $('ti-b').innerHTML = ''; err(e.message || 'This file could not be read.'); }
    }
    $('ti-x').addEventListener('click', close); $('ti-c').addEventListener('click', close);
    $('ti-f').addEventListener('change', (e) => take(e.target.files[0]));
    const dr = $('ti-drop'); ['dragover', 'dragleave', 'drop'].forEach((t) => dr.addEventListener(t, (e) => { e.preventDefault(); dr.classList.toggle('on', t === 'dragover'); if (t === 'drop') take(e.dataTransfer.files[0]); }));
    go.addEventListener('click', async () => {
      const list = res.list, imp = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); let done = 0; go.disabled = true; err('');
      try {
        for (let i = 0; i < list.length; i += 400) { go.textContent = `Saving ${Math.min(i + 400, list.length)} of ${list.length}…`; const r = await api('POST', { saveMany: list.slice(i, i + 400), imp }); done += r.added.length; J.entries = (J.entries || []).concat(r.added); }
        close(); J.day = J.week = ''; J.keep = { text: `${done} trade${done === 1 ? '' : 's'} imported from ${name}.`, ok: true }; msg(J.keep.text); undoBtn(imp, done); drawJournal();
      } catch (e) { err((done ? `${done} trades were saved, the rest was not: ` : 'Not saved: ') + (e.status ? e.message : 'no connection') + '. Press Import again; nothing is added twice.'); if (done) { drawJournal(); } draw(); }
    });
    d.showModal();
  }
  function undoBtn(imp, n) {
    const m = $('tj-msg'); if (!m) return; const b = D.createElement('button'); b.type = 'button'; b.className = 'tj-soft'; b.textContent = 'Undo this import'; m.after(b); const gone = () => b.remove(); setTimeout(gone, 10 * 60e3);
    b.addEventListener('click', async () => { b.disabled = true; try { const r = await api('POST', { removeImport: imp }); J.entries = null; await loadEntries(); J.keep = { text: `${r.removed} of ${n} trades taken out again.${r.kept ? ` ${r.kept} stay because you wrote notes on them.` : ''}`, ok: true }; msg(J.keep.text); gone(); drawJournal(); } catch (e) { b.disabled = false; msg('Not undone: ' + (e.status ? e.message : 'no connection') + '.', true); } });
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
        <label class="tj-f"><span>Opened (for the exit lab)</span><input class="tj-in" name="openedAt" type="datetime-local" value="${esc(dtl(e.openedAt))}"></label>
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
      ${root.tjMore ? `<fieldset class="tj-f"><legend>Any mistake? The journal then adds up what each one costs</legend><div class="tj-pick">${root.tjMore.MISTAKES.map((m) => `<label><input type="checkbox" name="mist" value="${m}"${(e.tags || []).includes(m) ? ' checked' : ''}><span>${m}</span></label>`).join('')}</div></fieldset>` : ''}
      <div class="tj-grid"><label class="tj-f"><span>Lesson</span><input class="tj-in" name="lesson" maxlength="600" value="${esc(e.lesson || '')}" placeholder="One thing to keep or change"></label>
        <label class="tj-f"><span>Tags</span><input class="tj-in" name="tags" maxlength="200" value="${esc((e.tags || []).filter((t) => !root.tjMore || !root.tjMore.MISTAKES.includes(t)).join(', '))}" placeholder="london, news, a-plus"></label></div>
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
      const body = man ? { src: 'manual', ...(e.id ? { id: e.id } : {}), symbol: g('symbol'), side: g('side'), closedAt: g('closedAt') ? new Date(g('closedAt')).toISOString() : '', openedAt: g('openedAt') ? new Date(g('openedAt')).toISOString() : null, lots: num('lots'), entry: num('entry'), exit: num('exit'), net: num('net'), ccy: g('ccy').toUpperCase() || null }
        : { src: 'ct', ...(e.id ? { id: e.id } : {}), key: e.key, symbol: e.symbol, side: e.side, openedAt: e.openedAt || null, closedAt: e.closedAt, lots: e.lots, entry: e.entry, exit: e.exit, net: e.net, ccy: e.ccy, account: e.account, live: !!e.live };
      Object.assign(body, { stop: num('stop'), setup: g('setup'), plan: g('plan') || null, mood: g('mood') || null, rating: g('rating') ? +g('rating') : null, notes: g('notes'), lesson: g('lesson'), tags: f.getAll('mist').concat(g('tags').split(',')) });
      if (body.tags.filter((t) => t.trim()).length > 8) { $('tj-ferr').textContent = 'At most 8 mistakes and tags on one trade.'; return; }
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
    if (LJ.key !== key) J.open = J.day = J.week = ''; LJ.key = key; LJ.id = null; LJ.at = 0; LJ.controller = null; J.trades = []; J.busy = !!key;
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
  root.addEventListener('hashchange', () => { J.shown = (location.hash || '').split('/')[0] === '#journal'; if (!J.shown) { J.keep = null; if (J.open) { J.open = ''; pushed = false; } } });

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
