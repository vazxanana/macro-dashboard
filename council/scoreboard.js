// The edge scoreboard's pure functions: one row per strategy stream with n, mean R, t and a verdict, built from council-data files.
// They were part of the Desk's Council Research tab (script#ms-sb-js) until 3 Dec 2026, when that tab was removed; the daily owner
// digest (council/digest.mjs loadScoreboard) still builds its rows with them. A plain script run with a `window` object: it sets
// window.MS_SB and touches nothing else. tests/scoreboard.test.mjs runs it.
(function (W) {
  'use strict';
  var DAY = 86400;
  var SYS_K = ['replica', 'mosha-bo', 'mcycle', 'trend', 'gtrend', 'gtrend5', 'gtl', 'geg', 'gmp'];   // keep in step with SYS_K in the main script
  var SYS_ON = { replica: function (c) { return (c.replicaLive || []).length > 0; }, 'mosha-bo': function (c) { return !!c.moshaBo; }, mcycle: function (c) { return !!c.moshaCycle; }, trend: function (c) { return (c.cryptoTrend || []).length > 0 && !c.cryptoTrendShadow; },
    gtrend: function (c) { return !!c.goldTrend; }, gtrend5: function (c) { return !!c.goldTrendFast && !c.goldTrendFastShadow; }, gtl: function (c) { return !!c.goldTL; }, geg: function (c) { return !!c.goldEG; }, gmp: function (c) { return !!c.goldMP; } };
  var VARIANT = { nofri: 'ICT A-setups, skip Fridays', h1opp: 'ICT A-setups against or without H1 structure', dip: 'ICT dip-buy (NQ / ES)' };
  var ASK = /^(promote|promoteIf|demote|skipMarket|skipSession|dataSource|ictFilter)$/;
  // supported-book (owner, 11 Nov 2026): config.ownerShadow[k] = unix time from which the system's new trades are paper shadows
  var OWNER_SH = function (c, k) { var o = c && c.ownerShadow; return o && o[k] ? +o[k] || 1 : 0; };
  var shWhy = function (t) { return 'paper shadow by the owner' + (t > 1 ? ' since ' + new Date(t * 1000).toISOString().slice(0, 10) : '') + ': same rule, recorded, never alerted; its earlier live trades stay in its record'; };
  var num = function (v) { return typeof v === 'number' && isFinite(v); };
  var closedSt = function (s) { return s === 'win' || s === 'loss' || s === 'be'; };
  var tsec = function (v) { if (num(v)) return v > 1e11 ? v / 1000 : v; var d = Date.parse(v); return isFinite(d) ? d / 1000 : null; };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var cap = function (s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  // Overnight financing of a system replay row (11 Nov 2026, owner approved the cost): the replay's R is after the spread only, so a
  // gold buy also pays what the Trader charges a closed trade (council/fills.mjs nights / financing / rowFinancing, mirrored here;
  // tests/scoreboard.test.mjs compares the two), at the rate the Trader publishes in snapshot.costs.financing.perNight. With no
  // rate on file (an older snapshot) nothing is charged and the row does not say "after financing". A row with a stamped cost: 0.
  var nightsOf = function (t, c) { var n = 0, d, w; if (!num(t) || !num(c)) return 0;
    for (d = Math.floor(t / 86400) * 86400 + 79200; d < c; d += 86400) { if (d <= t) continue; w = new Date(d * 1000).getUTCDay(); if (w >= 1 && w <= 5) n += w === 3 ? 3 : 1; } return n; };
  var finOf = function (x, rates) { var rate = rates && x && x.side !== 'sell' ? +rates[x.market] : 0; if (!(rate > 0) || num(x.Rnet) || num(x.costR)) return 0;
    var r0 = +x.r0 || Math.abs(x.entry - (x.stop0 != null ? x.stop0 : x.stop)), nn = nightsOf(x.filled != null ? x.filled : x.opened, x.closed);
    return nn > 0 && x.entry > 0 && r0 > 0 ? nn * rate * x.entry / r0 * (x.rawR != null && x.size ? x.size : 1) : 0; };
  // one closed trade as a curve point: R after costs where recorded (Rnet), plus what the equity-curve tooltip shows (#ms-eq-js)
  var tp = function (x, t) { var o = { t: t, R: num(x.Rnet) ? +x.Rnet : +x.R, g: +x.R, m: x.short || x.label || x.market, sd: x.side, st: x.status, o: x.opened };
    if (num(x.costR)) o.c = x.costR; if (x.shadow) o.sh = 1; if (x.grade && x.grade.letter) o.gr = x.grade.letter; if (x.id != null) o.id = String(x.id); return o; };   // id: the readout opens the trade (#ms-trv-js)

  // n, win rate, R per trade, total, max drawdown (peak to trough of the cumulative R), t of the mean, halves by time, last 30 days
  function stats(pts, now) {
    var P = (pts || []).filter(function (p) { return p && num(p.R); }).slice().sort(function (a, b) { return (a.t || 0) - (b.t || 0); });
    var n = P.length; if (!n) return { n: 0, curve: [] };
    var sum = 0, w = 0, peak = 0, dd = 0, curve = [];
    P.forEach(function (p) { sum += p.R; if (p.R > 0) w++; curve.push(sum); if (sum > peak) peak = sum; if (sum - peak < dd) dd = sum - peak; });
    var m = sum / n, sd = n > 1 ? Math.sqrt(P.reduce(function (a, p) { return a + (p.R - m) * (p.R - m); }, 0) / (n - 1)) : 0;
    var mean = function (A) { return A.length ? A.reduce(function (a, p) { return a + p.R; }, 0) / A.length : null; };
    var h = n >> 1, A1 = P.slice(0, h), A2 = P.slice(h), L = now ? P.filter(function (p) { return p.t && p.t >= now - 30 * DAY; }) : [];
    // t of the mean; when every trade has the same R (no spread) t is undefined: tFlat keeps its sign for the verdict and the sort
    return { n: n, wins: w, wr: w / n, exp: m, R: sum, dd: dd, t: sd > 0 && n > 1 ? m / (sd / Math.sqrt(n)) : null, tFlat: sd === 0 && n > 1 && m !== 0 ? (m > 0 ? 1 : -1) : 0,
      h1: A1.length ? { n: A1.length, exp: mean(A1) } : null, h2: A2.length ? { n: A2.length, exp: mean(A2) } : null,
      l30: { n: L.length, exp: mean(L), R: L.reduce(function (a, p) { return a + p.R; }, 0) }, from: P[0].t || null, to: P[n - 1].t || null, split: h, curve: curve, P: P };
  }
  var tv = function (s) { return num(s.t) ? s.t : s.tFlat ? s.tFlat * 1e6 : 0; };
  // What the verdict chip SAYS (11 Nov 2026). The machine verdict r.v never changes (the digest and the week pane compare it);
  // an Edge / Promising whose row has under FWD_MIN closed forward (live or paper) trades rests on a backtest replay and says so.
  var VL = { edge: 'Edge', promising: 'Promising', unclear: 'Unclear', losing: 'Losing', few: 'Too few' };
  var FWD_MIN = 20;   // the scoreboard's own "too few" line
  function shown(r) {
    var v = r && r.v, n = (r && r.s && r.s.n) || 0, f = r && r.fwd, out = { label: VL[v] || '', bt: false, tip: '' };
    if ((v !== 'edge' && v !== 'promising') || !num(f) || f >= FWD_MIN) return out;
    var u = r.sys === 'Macro' ? 'scored days' : 'trades', one = r.sys === 'Macro' ? 'scored day' : 'trade', sm = r.fwdSame;
    out.bt = true; out.label = VL[v] + ' (backtest only)';
    out.tip = (f === 0 ? 'None of this row’s ' + n + ' ' + u + ' is a forward (live or paper) ' + one + ': all of them are a backtest replay.'
      : 'Only ' + f + ' of this row’s ' + n + ' ' + u + ' ' + (f === 1 ? 'is a forward (live or paper) ' + one : 'are forward (live or paper) ' + u) + ', under ' + FWD_MIN + ' and too few to judge; the rest are a backtest replay.')
      + ' A backtest is not a forward record.'
      + (sm ? (sm.live + sm.shadow ? ' The same setup’s forward record is its own row: ' + (sm.live + sm.shadow) + ' closed (' + sm.live + ' live, ' + sm.shadow + ' shadow).' : ' The same setup has no closed forward trade yet.') : '');
    return out;
  }
  function verdict(s) {
    if (!s || !s.n || s.n < 20) return 'few';
    var t = tv(s);
    if (t >= 2 && s.h1 && s.h2 && s.h1.exp > 0 && s.h2.exp > 0) return 'edge';
    if (s.exp > 0 && t >= 1) return 'promising';
    if (s.exp < 0 && t <= -1) return 'losing';
    return 'unclear';
  }
  // evidence first: streams with 20+ trades by t (strongest edge first, strongest loser last), then the thin ones by n
  function byEvidence(a, b) {
    var ta = a.s.n >= 20, tb = b.s.n >= 20; if (ta !== tb) return ta ? -1 : 1;
    if (!ta) return b.s.n - a.s.n;
    return tv(b.s) - tv(a.s) || b.s.n - a.s.n;
  }
  // the Trader's live filters (council/proposals.mjs passesLive): the replay is judged under each setup's current rule
  function passesLive(t, f) {
    if (!f) return true;
    for (var c of ['d1', 'cf', 'choch', 'm15c']) if (f[c] && t[c] !== undefined && t[c] !== f[c]) return false;
    if (f.struct && t.struct && t.struct !== 'n/a' && t.struct !== f.struct) return false;
    if ((f.noSession || []).indexOf(t.session) >= 0) return false;
    if (f.minRR && !(t.rr >= f.minRR)) return false;
    if (f.maxRR && t.rr > f.maxRR) return false;
    if ((f.noMarket || []).indexOf(t.market) >= 0) return false;
    return true;
  }
  // robustness.json is still being built elsewhere: take every object that carries a robust / fragile / not-proven verdict
  function rv(v) { v = String(v || '').toLowerCase(); return /not[\s_-]*robust/.test(v) ? 'fragile' : /not[\s_-]*(proven|supported)|unproven|insufficient|inconclusive/.test(v) ? 'notproven' : /fragile/.test(v) ? 'fragile' : /robust/.test(v) ? 'robust' : null; }
  function robustEntries(J) {
    var out = [];
    (function walk(o, hint, d) {
      if (!o || typeof o !== 'object' || d > 6) return;
      if (Array.isArray(o)) { o.forEach(function (x) { walk(x, hint, d + 1); }); return; }
      var v = [o.verdict, o.robustness, o.robust, o.status].find(function (x) { return typeof x === 'string' && rv(x); });
      if (v) out.push({ keys: [o.stream, o.id, o.key, o.rule, o.name, o.setup, o.system, o.label, hint].filter(function (x) { return typeof x === 'string' && x; }).map(norm), v: rv(v), why: String(o.why || o.note || o.reason || '') });
      Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') walk(o[k], k, d + 1); });
    })(J, '', 0);
    return out;
  }
  // each entry goes to the row(s) whose alias it matches best (exact, else the longest alias found as whole words in its name)
  function applyRobust(rows, J) {
    var E = robustEntries(J);
    E.forEach(function (e) {
      var best = 0, hit = [];
      rows.forEach(function (r) {
        var sc = 0; (r.aliases || []).map(norm).filter(Boolean).forEach(function (a) { e.keys.forEach(function (k) { var s = k === a ? 1000 + a.length : (' ' + k + ' ').indexOf(' ' + a + ' ') >= 0 ? a.length : 0; if (s > sc) sc = s; }); });
        if (sc > best) { best = sc; hit = [r]; } else if (sc && sc === best) hit.push(r);
      });
      hit.forEach(function (r) { if (!r.robust || best > (r.robustScore || 0)) { r.robust = e.v; r.robustWhy = e.why; r.robustScore = best; } });
    });
    return E.length;
  }
  // macro/forecast.json (being built): graded calls with R, or hit/miss (+1R / −1R), or totals only
  function macroRow(J, now) {
    if (!J || typeof J !== 'object') return null;
    // council/macro.mjs format: scorecard.live / .replay per asset = { n, hit, base, z, brier, pt }: the gold daily direction call, scored
    // hit +1R / miss -1R, its t = the hit rate against the base rate (z); the live log once it has 20+ days, else the walk-forward replay
    var SC = J.scorecard;
    if (SC && SC.replay && typeof SC.replay === 'object' && !Array.isArray(SC.replay)) {
      var lv = SC.live && SC.live.gold, use = lv && lv.n >= 20 ? lv : SC.replay.gold, isLive = use === lv;
      var mrow = { id: 'macro', sys: 'Macro', name: 'Macro forecast (gold)', code: 'strategist', src: (isLive ? 'live forecast log' : 'walk-forward replay') + ', daily direction, hit +1R / miss −1R', status: 'watch',
        statusWhy: 'paper only: the Macro strategist changes no rule or trade', pts: [], fwd: isLive ? use.n : (lv && +lv.n) || 0, aliases: ['macro', 'macro forecast', 'forecast', 'macro strategist'], ask: { text: 'Nothing · a forecast scorecard, not a trading rule' } };
      if (use && use.n) { mrow.agg = { n: use.n, wins: Math.round(use.hit * use.n), R: use.n * (2 * use.hit - 1), t: num(use.z) ? use.z : null };
        mrow.note = 'Hit rate ' + Math.round(use.hit * 100) + '% against a ' + Math.round(use.base * 100) + '% base rate over ' + use.n + ' days (t = z of the hit rate against the base rate' + (num(use.brier) ? '; Brier ' + use.brier + ' vs 0.25 for a coin flip' : '') + (use.pt != null ? '; Pesaran-Timmermann ' + use.pt : '') + ').' + (lv && lv.n && !isLive ? ' Live log: ' + lv.n + ' days so far.' : ''); }
      else mrow.note = 'No scored forecasts yet.';
      return mrow;
    }
    var S = J.scorecard || J.score || J.track || J, hitMode = false;
    var list = [S.calls, S.history, S.items, S.forecasts, S.record, S.graded, J.calls, J.history, J.forecasts, J.graded, Array.isArray(S) ? S : null].find(function (a) { return Array.isArray(a) && a.length; }) || [];
    var pts = [];
    list.forEach(function (x) {
      if (!x || typeof x !== 'object') return;
      var R = [x.R, x.r, x.ret, x.pnlR].find(num);
      if (R == null) {
        var h = [x.hit, x.correct, x.ok, x.right].find(function (v) { return typeof v === 'boolean'; });
        var rs = x.result || x.outcome || x.grade;
        if (h == null && typeof rs === 'string') { rs = rs.toLowerCase(); h = /^(hit|win|correct|right|yes)/.test(rs) ? true : /^(miss|loss|wrong|no)/.test(rs) ? false : null; }
        if (h == null) return; R = h ? 1 : -1; hitMode = true;
      }
      pts.push({ t: tsec(x.resolved != null ? x.resolved : x.resolvedAt != null ? x.resolvedAt : x.closed != null ? x.closed : x.at != null ? x.at : x.date != null ? x.date : x.t), R: R });
    });
    var row = { id: 'macro', sys: 'Macro', name: 'Macro forecast', src: pts.length ? (hitMode ? 'graded calls, hit +1R / miss −1R' : 'graded calls') : 'scorecard', status: 'watch', pts: pts,
      aliases: ['macro', 'macro forecast', 'forecast'], ask: { text: 'Nothing · a forecast scorecard, not a trading rule' } };
    if (!pts.length) {
      var n = [S.n, S.count, S.total, S.graded].find(num), hits = [S.hits, S.wins, S.correct].find(num);
      if (num(n) && n > 0) row.agg = { n: n, wins: num(hits) ? hits : null, R: num(S.R) ? S.R : null };
      else row.note = 'The forecast file has no graded calls yet.';
    }
    return row;
  }
  function build(D) {
    D = D || {}; var now = D.now || Date.now() / 1000, cfg = D.config || {}, coach = D.coach || {}, rows = [];
    var props = Array.isArray(coach.proposals) ? coach.proposals : [], watch = Array.isArray(coach.ictWatch) ? coach.ictWatch : [];
    var F = cfg.filters || {}, focus = cfg.focusSetups || [], stopped = cfg.sleeveStopped || {}, names = {};
    var T = Array.isArray(D.trades) ? D.trades : [];
    T.forEach(function (x) { if (x && x.k && !names[x.k]) names[x.k] = (x.name || x.k) + (x.pair && !/^(Replica|Gold|Crypto)/.test(x.name || '') ? ' ' + x.pair : ''); });
    var RP = D.replay && Array.isArray(D.replay.trades) ? D.replay.trades.filter(function (x) { return x.k !== 'nq-open' || x.session === 'nyflip'; }) : [];
    RP.forEach(function (x) { if (x && x.k && !names[x.k]) names[x.k] = x.name || x.k; });
    var status = function (k) {
      if ((SYS_K.indexOf(k) >= 0 || k === 'nq-open') && OWNER_SH(cfg, k)) return ['shadow', shWhy(OWNER_SH(cfg, k))];
      if (SYS_K.indexOf(k) >= 0) return SYS_ON[k] && !SYS_ON[k](cfg) ? ['failed', 'switched off in the council config'] : ['live', 'main system, trades live on paper'];
      if (k === 'nq-open') return ['live', 'main system (NQ New York open run), forward paper'];
      var f = F[k] || {};
      if (stopped[k]) return ['failed', 'stopped by the live guard'];
      if (f.off) return ['failed', 'switched off in the council config'];
      if (focus.indexOf(k) >= 0) return ['live', 'engine setup trading live'];
      if (props.some(function (p) { return p.setup === k && (p.kind === 'promote' || p.kind === 'promoteIf'); })) return ['watch', 'the Coach proposes it for a live slot'];
      return ['shadow', 'followed in the shadow book only'];
    };
    var ask = function (k, st) {
      var P = props.filter(function (p) { return p.setup === k && ASK.test(p.kind); });
      if (P.length) return { n: P.length, text: P.map(function (p) { return cap(p.label || p.kind); }).join(' · '), href: '#council/systems' };
      if (st === 'failed') return { text: 'Nothing · switched off' };
      if (st === 'shadow' && (SYS_K.indexOf(k) >= 0 || k === 'nq-open')) return { text: 'Nothing · you moved it to shadow; its forward record decides' };
      if (st === 'live') return { text: SYS_K.indexOf(k) >= 0 || k === 'nq-open' ? 'Nothing pending' : 'Nothing pending · the guard moves it back at −0.30R a trade over 20+' };
      return { text: 'Nothing yet · the Coach proposes a live slot at 100+ replay trades, +0.10R a trade, both halves up', shadow: 1 };
    };
    var add = function (k, src, sk, pts, extra) {
      var st = status(k), r = { id: 'mer-' + k + '-' + sk, sys: 'Meridian', k: k, name: names[k] || k, code: k, src: src, status: st[0], statusWhy: st[1], pts: pts,
        fwd: sk === 'live' || sk === 'shadow' ? pts.length : 0, aliases: [k, names[k] || k, 'meridian ' + k], ask: ask(k, st[0]) };
      rows.push(Object.assign(r, extra || {}));
    };
    // forward: closed live and shadow trades by setup
    var G = {};
    // R after costs (council/fills.mjs annotateCosts: Rnet = R less costR) where the trade records it; g / c keep the gross R and the cost
    T.forEach(function (x) { if (!x || !x.k || !closedSt(x.status) || !num(x.R) || !x.closed) return; var key = x.k + (x.shadow ? '|sh' : '|lv'); (G[key] = G[key] || []).push(tp(x, x.closed)); });
    Object.keys(G).forEach(function (key) { var p = key.split('|'); add(p[0], p[1] === 'sh' ? 'forward, shadow book' : 'forward, live book', p[1] === 'sh' ? 'shadow' : 'live', G[key]); });
    // 30-day replay of the engine setups (backtest.json): filled trades under the current rule, after spread
    var B = D.backtest;
    if (B && !B.fake && Array.isArray(B.tradeCols) && Array.isArray(B.trades)) {
      var cols = B.tradeCols, BR = B.trades.map(function (r) { var o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); return o; })
        .filter(function (t) { return t.fill !== 0 && t.status !== 'open' && String(t.setup).indexOf('@') < 0 && num(t.R_none); });
      var BG = {}; BR.forEach(function (t) { (BG[t.setup] = BG[t.setup] || []).push(t); });
      Object.keys(BG).forEach(function (k) {
        var f = F[k] || {}, A = f.off ? BG[k] : BG[k].filter(function (t) { return passesLive(t, f); });
        add(k, (B.days || 30) + '-day replay' + (f.off ? ', no rule (off)' : ', current rule'), 'replay', A.map(function (t) { var c = (+t.cost || 0) + (+t.fin || 0); return { t: t.opened, R: t.R_none - c, g: t.R_none, c: c, m: t.market, sd: t.side, st: t.R_none > 0 ? 'win' : t.R_none < 0 ? 'loss' : 'be' }; }));   // fin: the replay's own financing column (gold buys held over a rollover), absent in an older file
      });
    }
    // system replays (research/replay-2w.json): the main systems over years of history
    var FR = D.snapshot && D.snapshot.costs && D.snapshot.costs.financing && D.snapshot.costs.financing.perNight || null, RF = {};
    var RG = {}; RP.forEach(function (x) { if (!closedSt(x.status) || !num(x.R) || !x.closed) return; var p = tp(x, x.closed), f = finOf(x, FR); if (f > 0) { p.R -= f; p.c = (p.c || 0) + f; RF[x.k] = 1; } (RG[x.k] = RG[x.k] || []).push(p); });
    Object.keys(RG).forEach(function (k) { add(k, 'system replay' + (D.replay.from ? ' since ' + String(D.replay.from).slice(0, 4) : '') + (RF[k] ? ', after financing' : ''), 'sysreplay', RG[k]); });

    // ICT desk
    var IR = D.ictReplay || {}, IT = Array.isArray(D.ictTrades) ? D.ictTrades : [], IS = D.ictShadow || {};
    var pt = function (x) { return x && closedSt(x.status) && num(x.R) && x.closed ? tp(x, x.closed) : null; };
    var ictFrom = IR.from && isFinite(Date.parse(IR.from)) ? 'replay since ' + new Date(Date.parse(IR.from)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'replay';
    var ictProps = props.filter(function (p) { return p.kind === 'ictFilter'; });
    if (Array.isArray(IR.trades) || IT.length || IR.totalsA) {
      var fwdA = IT.filter(function (x) { return x && x.aset; }).map(pt).filter(Boolean);
      var A = (IR.trades || []).filter(function (x) { return x && x.aset; }).map(pt).filter(Boolean).concat(fwdA);
      var ra = { id: 'ict-a', sys: 'ICT', name: 'ICT A-rule', code: 'A-setups', src: ictFrom + ' + forward (' + fwdA.length + ')', status: 'paper', statusWhy: 'ICT desk: paper only, the edge is not proven on 2023-26 cash data',
        pts: A, fwd: fwdA.length, aliases: ['ict a', 'ict a rule', 'ict a setups', 'ict a setup', 'a rule', 'a setups', 'ict desk', 'ict'],
        ask: ictProps.length ? { n: ictProps.length, text: ictProps.map(function (p) { return 'Adopt filter: ' + String(p.label || p.value).replace(/^ICT A-setups:\s*/, ''); }).join(' · '), href: '#council/systems' } : { text: 'Nothing yet · paper until about 30 closed forward A+ trades' } };
      if (!A.length && IR.totalsA) ra.agg = IR.totalsA;
      rows.push(ra);
    }
    var vs = {}; [IR.shadowByVariant, IR.totalsByVariant, IS.variants].forEach(function (o) { if (o && typeof o === 'object') Object.keys(o).forEach(function (v) { vs[v] = 1; }); });
    if (Array.isArray(IR.shadow) || IR.totalsDip || IS.variant) vs[IS.variant || 'dip'] = 1;
    Object.keys(vs).forEach(function (v) {
      var dipV = v === (IS.variant || 'dip');
      var rp = dipV ? (Array.isArray(IR.shadow) ? IR.shadow : (IR.shadowByVariant || {})[v]) : (IR.shadowByVariant || {})[v];
      var fw = dipV ? IS.trades : ((IS.variants || {})[v] || {}).trades;
      var fwP = (Array.isArray(fw) ? fw : []).map(pt).filter(Boolean), pts = (Array.isArray(rp) ? rp : []).map(pt).filter(Boolean).concat(fwP);
      var pr = ictProps.find(function (p) { return p.value === v; }), w = watch.find(function (p) { return p.value === v; });
      var r = { id: 'ict-' + v, sys: 'ICT', name: VARIANT[v] || 'ICT variant ' + v, code: v, src: ictFrom + ' + forward (' + fwP.length + ')',
        status: pr || w ? 'watch' : 'shadow', statusWhy: pr ? 'the Coach proposes this filter' : w ? 'on the Coach’s ICT watch list' : 'paper variant, recorded next to the A-rule', pts: pts, fwd: fwP.length,
        aliases: [v, VARIANT[v] || v, 'ict ' + v, v === 'dip' ? 'dip buy' : v, v === 'dip' ? 'ict dip' : v],
        ask: pr ? { n: 1, text: 'Adopt filter: ' + String(pr.label || v).replace(/^ICT A-setups:\s*/, ''), href: '#council/systems' } : w ? { text: 'Nothing yet · on the Coach’s watch list (proposed when the trades it drops lose at t ≤ −2)', href: '#council/systems' } : { text: 'Nothing yet · paper candidate' } };
      if (w && w.why) r.note = w.why;
      if (!pts.length) { var tot = (IR.totalsByVariant || {})[v] || (dipV ? IR.totalsDip : null); if (tot && tot.n) r.agg = tot; }
      rows.push(r);
    });

    // cTrader demo mirror: closed demo positions (council R less the fill slippage), plus the execution summary
    var M = D.mirror;
    if (M && (M.execution || M.state)) {
      var X = M.execution || {}, map = (M.state && M.state.map) || {};
      var mp = Object.keys(map).map(function (id) { return map[id]; }).filter(function (m) { return m && num(m.councilR) && m.closedAt; }).map(function (m) { return { t: tsec(m.closedAt), R: m.councilR - (num(m.slipR) ? m.slipR : 0), g: m.councilR, c: num(m.slipR) ? m.slipR : null, m: m.market || m.symbol, sd: m.side }; });
      var sg = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + 'R'; };
      rows.push({ id: 'mirror', sys: 'cTrader', name: 'cTrader demo mirror', code: 'demo', src: 'demo fills, council R less slippage', status: 'paper', statusWhy: (M.state && M.state.status) || 'demo account',
        pts: mp, fwd: mp.length, aliases: ['mirror', 'ctrader', 'ctrader mirror', 'ctrader demo', 'demo mirror'], ask: { text: 'Nothing · demo account only' },
        note: X.n ? X.n + ' demo fill' + (X.n === 1 ? '' : 's') + '; slippage against the council entry ' + sg(X.meanSlipR) + ' on average (median ' + sg(X.medianSlipR) + ', worst ' + sg(X.worstSlipR) + ')' + (X.medianLagSec != null ? ', median ' + X.medianLagSec + ' s to the demo order' : '') + '.' : 'No demo fills yet.' });
    }
    var mr = macroRow(D.macro, now); if (mr) rows.push(mr);

    rows.forEach(function (r) {
      r.s = r.agg && !(r.pts || []).length ? { n: +r.agg.n || 0, wins: r.agg.wins, wr: num(r.agg.wins) && r.agg.n ? r.agg.wins / r.agg.n : null, exp: num(r.agg.R) && r.agg.n ? r.agg.R / r.agg.n : null, R: num(r.agg.R) ? r.agg.R : null, dd: null, t: num(r.agg.t) ? r.agg.t : null, h1: null, h2: null, l30: null, curve: [], agg: true } : stats(r.pts, now);
      r.v = verdict(r.s);
      if (r.ask && r.ask.shadow && r.v === 'losing') r.ask = { text: 'Nothing · it loses, so it stays in the shadow book' };
    });
    // display only: r.v stays the machine verdict; vShow / vBt / vTip are what the chip says (shown())
    var FW = {}; rows.forEach(function (r) { if (r.sys === 'Meridian' && r.k && r.fwd) { var o = FW[r.k] = FW[r.k] || { live: 0, shadow: 0 }; o[/-shadow$/.test(r.id) ? 'shadow' : 'live'] += r.fwd; } });
    rows.forEach(function (r) { if (r.sys === 'Meridian' && r.k && r.fwd === 0) r.fwdSame = FW[r.k] || { live: 0, shadow: 0 };
      var d = shown(r); r.vShow = d.label; r.vBt = d.bt; r.vTip = d.tip; });
    if (D.robust) applyRobust(rows, D.robust);
    return rows.sort(byEvidence);
  }
  // the approvals waiting for the owner (all Coach proposals that need an OK)
  function waiting(coach) { return (coach && Array.isArray(coach.proposals) ? coach.proposals : []).filter(function (p) { return ASK.test(p.kind); }); }
  var API = { stats: stats, verdict: verdict, byEvidence: byEvidence, build: build, shown: shown, FWD_MIN: FWD_MIN, robustEntries: robustEntries, applyRobust: applyRobust, macroRow: macroRow, passesLive: passesLive, waiting: waiting, nightsOf: nightsOf, finOf: finOf };
  W.MS_SB = API;
})(window);
