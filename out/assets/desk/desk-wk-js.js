// This week (8 Nov 2026, owner: "a beautiful weekly report on my phone"). Council → This week (#council/week), admin only.
// Built only from council-data files: trades.json + research.json (Meridian live, shadow and research paper trades), ict/trades.json +
// ict/replay.json + ict/shadow.json (ICT desk), coach.json (proposals, ledger, decay from council/decay.mjs), config.json history
// (rule changes, by you or the Coach), research/robustness.json, macro/forecast.json, digest.json (the shared verdict record:
// robustness and edge-decay changes, council/digest.mjs recordVerdicts), snapshot.json + ict/snapshot.json (prices for open positions), health.json,
// research/ledger.json (the research ledger: the studies that landed this week, council/research-ledger.mjs). It changes nothing.
// Weeks run Monday 00:00 to Sunday 24:00 UTC, as the council and the digest count days. After costs: Meridian Rnet (council/fills.mjs),
// ICT less the CME micro round trip (council/digest.mjs ICT_COST_PTS), research trades carry no cost and show gross.
// Pure functions are on window.MS_WEEK (tests/week-report.test.mjs runs them without a page).
(function (W) {
  'use strict';
  var DAY = 86400, WEEK = 7 * DAY;
  var num = function (v) { return typeof v === 'number' && isFinite(v); };
  var arr = function (a) { return Array.isArray(a) ? a : []; };
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  var DONE = { win: 1, loss: 1, be: 1 };
  var ICT_COST_PTS = { nq: 1.37, es: 1.0, ym: 5.5, rty: 0.55, gc: 0.42 };   // council/digest.mjs ICT_COST_PTS (keep in step)
  var VARIANT = { nofri: 'ICT A-setups, skip Fridays', h1opp: 'ICT A-setups against H1 structure', dip: 'ICT dip-buy (NQ / ES)', silver: 'ICT on silver', strail: 'ICT A-setups, structure trail' };
  var RES_NAME = { replica: 'Replica on forex and crypto', cycle: 'Crypto cycle', 'gold-nyrun': 'Gold New York run', 'nq-open': 'NQ open run, research sessions' };
  var ASK = /^(promote|promoteIf|demote|skipMarket|skipSession|dataSource|ictFilter)$/;   // council/alerts.mjs actionable

  // ─── pure ───
  var closedAt = function (x) { return x.closed || x.exitAt || null; };
  var isClosed = function (x) { return !!x && !!DONE[x.status] && num(x.R) && !!closedAt(x); };
  var merNet = function (x) { return num(x.Rnet) ? x.Rnet : num(x.costR) ? x.R - x.costR * (x.size || 1) : x.R; };   // council/digest.mjs merNet
  var r0Of = function (x) { return +x.r0 || Math.abs(x.entry - (x.stop0 != null ? x.stop0 : x.stop)); };
  var ictNet = function (x) { if (num(x.Rnet)) return x.Rnet; var r0 = r0Of(x), c = ICT_COST_PTS[x.market] || 0; return r0 > 0 ? x.R - c / r0 * (x.size || 1) : x.R; };
  // Monday 00:00 UTC of the week holding unix time t
  function weekOf(t) { var d = Math.floor(t / DAY), wd = (new Date(d * DAY * 1000).getUTCDay() + 6) % 7; return (d - wd) * DAY; }
  // the Trader's live Meridian list (council/alerts.mjs alertable): live trades.json plus the NQ open run's forward paper in research.json
  var nqLive = function (x) { return x.k === 'nq-open' && !x.shadow && !/-x$/.test(x.session || ''); };
  // research shadow streams (shadow: true in research.json, e.g. 'nyflip-trend': the regime study's trend-on copy of the NQ open run)
  var nqShadow = function (x) { return x.k === 'nq-open' && !!x.shadow; };
  function merName(x, names) { if (names[x.k]) return names[x.k]; var n = x.name || x.k, p = x.pair || ''; return p && p.indexOf(n) === 0 ? p : n + (p && !/^(Replica|Gold|Crypto)/.test(n) ? ' ' + p : ''); }

  // every closed paper trade as one record: { key (system), name, grp live | shadow | research, desk, t (close), R gross, net, ck (cost on record) }
  function records(D) {
    D = D || {}; var out = [], names = {};
    arr(D.coach && D.coach.decay && D.coach.decay.systems).forEach(function (s) { if (s && s.id && s.name) names[s.id] = s.name; });
    var rec = function (x, desk, grp, key, name, net, ck) {
      var R = +x.R; out.push({ id: x.id, key: key, name: name, grp: grp, desk: desk, t: closedAt(x), o: x.opened, R: r2(R), net: r2(net), cost: ck ? r2(R - net) : null, ck: ck,
        mk: x.short || x.label || String(x.market || '').toUpperCase(), side: x.side, st: x.status, src: x.replay ? 'replay' : 'forward', x: x });
    };
    arr(D.trades).forEach(function (x) { if (!isClosed(x)) return; rec(x, 'Meridian', x.shadow ? 'shadow' : 'live', 'm:' + x.k + (x.shadow ? ':s' : ''), merName(x, names), merNet(x), num(x.Rnet) || num(x.costR)); });
    arr(D.research).forEach(function (x) {
      if (!isClosed(x) || x.void) return;
      if (nqShadow(x)) { rec(x, 'Meridian', 'shadow', 'm:nq-open:' + (x.session || 'shadow'), (x.name || 'NQ open run shadow') + ' (shadow)', merNet(x), num(x.Rnet) || num(x.costR)); return; }
      if (nqLive(x)) { var ny = x.session === 'nyflip'; rec(x, 'Meridian', 'live', 'm:nq-open' + (ny ? '' : ':old'), ny ? names['nq-open'] || 'NQ New York open run' : 'NQ open, retired sessions', merNet(x), num(x.Rnet) || num(x.costR)); return; }
      rec(x, 'Meridian', 'research', 'r:' + x.k, RES_NAME[x.k] || x.name || x.k, merNet(x), num(x.Rnet) || num(x.costR));
    });
    // ICT desk: the forward record, and the desk replay where the forward record has no copy of the signal
    var IR = D.ictReplay || {}, IT = arr(D.ictTrades), IS = D.ictShadow || {}, fwd = {};
    IT.forEach(function (x) { if (x && x.id) fwd[x.id] = 1; });
    var ict = function (x) { if (!isClosed(x) || x.valid === false) return; var ck = r0Of(x) > 0 && !!ICT_COST_PTS[x.market];
      rec(x, 'ICT', x.aset ? 'live' : 'shadow', x.aset ? 'i:a' : 'i:all', x.aset ? names['ict-a'] || 'ICT A-setups' : 'ICT other graded signals', ictNet(x), ck); };
    IT.forEach(ict);
    arr(IR.trades).forEach(function (x) { if (x && !fwd[String(x.id).replace(/-r$/, '')]) ict(x); });
    var vt = function (v, L) { arr(L).forEach(function (x) { if (!isClosed(x)) return; rec(x, 'ICT', 'shadow', 'i:v:' + v, (VARIANT[v] || 'ICT variant ' + v) + ' (paper)', ictNet(x), r0Of(x) > 0 && !!ICT_COST_PTS[x.market]); }); };
    vt(IS.variant || 'dip', IS.trades);
    Object.keys(IS.variants || {}).forEach(function (v) { vt(v, (IS.variants[v] || {}).trades); });
    return out;
  }
  function tally(L) {
    var o = { n: 0, w: 0, l: 0, R: 0, net: 0, ck: true, rp: 0 };
    L.forEach(function (r) { o.n++; if (r.R > 0) o.w++; else if (r.R < 0) o.l++; o.R += r.R; o.net += r.net; if (!r.ck) o.ck = false; if (r.src === 'replay') o.rp++; });
    o.R = r2(o.R); o.net = r2(o.net); o.cost = r2(o.R - o.net); return o;
  }
  // the week starting at wk (Monday 00:00 UTC): rows per system, per book totals, best and worst trades per book
  function build(D, wk, all) {
    all = all || records(D); var from = wk, to = wk + WEEK;
    var inW = all.filter(function (r) { return r.t >= from && r.t < to; }), by = {};
    inW.forEach(function (r) { (by[r.key] = by[r.key] || { key: r.key, name: r.name, grp: r.grp, desk: r.desk, list: [] }).list.push(r); });
    var rows = Object.keys(by).map(function (k) { var o = by[k], t = tally(o.list); o.list.sort(function (a, b) { return a.t - b.t; }); return Object.assign(o, t); })
      .sort(function (a, b) { return b.net - a.net; });
    var books = {}, best = {}, worst = {};
    ['live', 'shadow', 'research'].forEach(function (g) {
      var L = inW.filter(function (r) { return r.grp === g; }); books[g] = tally(L);
      var S = L.slice().sort(function (a, b) { return b.net - a.net; });
      best[g] = S.filter(function (r) { return r.net > 0; }).slice(0, 3);
      worst[g] = S.filter(function (r) { return r.net < 0; }).reverse().slice(0, 3);
    });
    var tsOf = function (f) { var T = all.filter(f).map(function (r) { return r.t; }); return T.length ? Math.min.apply(null, T) : null; };
    return { from: from, to: to, rows: rows, books: books, best: best, worst: worst,
      merLive: tally(inW.filter(function (r) { return r.grp === 'live' && r.desk === 'Meridian'; })), ictA: tally(inW.filter(function (r) { return r.key === 'i:a'; })),
      firstMer: tsOf(function (r) { return r.desk === 'Meridian'; }), first: tsOf(function () { return true; }) };
  }
  // the weeks there is anything to show: from the first closed trade's week to the current week
  function weeks(all, now) { var T = all.map(function (r) { return r.t; }).filter(num), last = weekOf(now), first = T.length ? weekOf(Math.min.apply(null, T)) : last; return { first: Math.min(first, last), last: last }; }

  // config.json history in [from, to): who changed what and why; Coach entries carry the ledger's before / 30-day check
  var actor = function (by) { by = String(by || ''); return by === 'user' ? 'you' : /^coach/.test(by) ? 'coach' : 'fix'; };
  function rules(config, coach, from, to) {
    var led = arr(coach && coach.ledger);
    return arr(config && config.history).map(function (h) {
      var t = Date.parse(h && h.at) / 1000; if (!num(t) || t < from || t >= to) return null;
      var l = led.filter(function (x) { return x && x.at === h.at && x.change === h.change; })[0];
      return { t: t, by: String(h.by || ''), who: actor(h.by), change: String(h.change || ''), why: String(h.why || ''), before: l && l.before || null, due: l && l.d30 && l.d30.due || null };
    }).filter(Boolean).sort(function (a, b) { return b.t - a.t; });
  }
  // robustness verdicts against a baseline map { claim id: verdict } (digest.json robust, written by the daily digest)
  var robustMap = function (J) { var o = {}; arr(J && J.claims).forEach(function (c) { if (c && c.id && c.verdict) o[c.id] = c.verdict; }); return o; };
  function robustChanges(J, prev) {
    if (!prev || typeof prev !== 'object') return [];
    return arr(J && J.claims).filter(function (c) { return c && c.id && c.verdict && prev[c.id] && prev[c.id] !== c.verdict; })
      .map(function (c) { return { id: c.id, name: c.name || c.id, was: prev[c.id], to: c.verdict, status: c.status || '', why: arr(c.why) }; });
  }
  // the shared verdict record (digest.json, council/digest.mjs recordVerdicts: written every council round and at each 6-hour
  // decay reading): `changes` = [{ at, kind: 'robust' | 'decay', id, name, from, to }], the last 200. Those of one kind in the
  // week [from, to), newest first.
  function changeLog(dg, kind, from, to) {
    return arr(dg && dg.changes).map(function (c) { var t = Date.parse(c && c.at) / 1000; return c && c.kind === kind && c.id && num(t) && t >= from && t < to ? { id: c.id, name: c.name || c.id, was: c.from, to: c.to, t: t } : null; })
      .filter(Boolean).sort(function (a, b) { return b.t - a.t; });
  }
  // robustness verdict changes of the week: the record's log, and (current week only) what research/robustness.json shows against the
  // record's last snapshot (the council writes it every round, so at most a few minutes of lag); status and reasons from the claim now
  function robustWeek(J, dg, from, to, live) {
    var L = changeLog(dg, 'robust', from, to), by = {}; arr(J && J.claims).forEach(function (c) { if (c && c.id) by[c.id] = c; });
    if (live && dg && dg.robust) robustChanges(J, dg.robust).forEach(function (c) { if (!L.some(function (x) { return x.id === c.id && x.to === c.to; })) L.unshift({ id: c.id, name: c.name, was: c.was, to: c.to, t: null }); });
    return L.map(function (c) { var q = by[c.id]; return { id: c.id, name: (q && q.name) || c.name, was: c.was, to: c.to, t: c.t, status: (q && q.status) || '', why: arr(q && q.why) }; });
  }
  // edge-decay status changes of the week (coach.json decay systems, council/decay.mjs), the same way
  // the edge-decay chips count what the rows show (11 Nov): live systems only, "too few to judge" apart from healthy, and the
  // shadow systems the monitor flags (decaying / watch) named in their own chip instead of vanishing from the counts
  function decayCount(S) { var c = { healthy: 0, watch: 0, decaying: 0, few: 0, shadow: 0 };
    arr(S).forEach(function (s) { if (!s) return; if (!s.live) { if (!s.few && (s.status === 'decaying' || s.status === 'watch')) c.shadow++; return; } if (s.few) c.few++; else if (c[s.status] != null) c[s.status]++; }); return c; }
  function decayWeek(decay, dg, from, to, live) {
    var L = changeLog(dg, 'decay', from, to), by = {}; arr(decay && decay.systems).forEach(function (s) { if (s && s.id) by[s.id] = s; });
    if (live && dg && dg.decay) arr(decay && decay.systems).forEach(function (s) { if (s && s.id && s.status && dg.decay[s.id] && dg.decay[s.id] !== s.status && !L.some(function (x) { return x.id === s.id && x.to === s.status; })) L.unshift({ id: s.id, name: s.name || s.id, was: dg.decay[s.id], to: s.status, t: null }); });
    return L.map(function (c) { var q = by[c.id]; return { id: c.id, name: (q && q.name) || c.name, was: c.was, to: c.to, t: c.t, live: q ? !!q.live : null, desk: (q && q.desk) || '', why: arr(q && q.why) }; });
  }
  // open now: live Meridian (trades.json, the NQ open run) and the ICT desk's forward record, floating R from the latest prices
  function openNow(D) {
    D = D || {}; var px = function (mk) { var a = D.snap && D.snap.markets && D.snap.markets[mk], b = D.ictSnap && D.ictSnap.markets && D.ictSnap.markets[mk];
      return a && +a.price > 0 ? +a.price : b && +b.price > 0 ? +b.price : null; };
    var out = [], sh = 0;
    var add = function (x, desk) {
      var p = px(x.market), r0 = r0Of(x), dir = x.side === 'sell' ? -1 : 1, pend = x.status === 'pending';
      out.push({ desk: desk, x: x, pend: pend, mk: x.short || x.label || String(x.market || '').toUpperCase(), side: x.side, sys: desk === 'ICT' ? (x.aset ? 'ICT A-setup' : 'ICT ' + ((x.grade && x.grade.letter) || 'signal')) : x.name || x.k,
        px: p, R: !pend && p > 0 && r0 > 0 ? r2(dir * (p - x.entry) / r0 * (x.size || 1)) : null, o: x.opened });
    };
    arr(D.trades).forEach(function (x) { if (!x || (x.status !== 'open' && x.status !== 'pending')) return; if (x.shadow) sh++; else add(x, 'Meridian'); });
    arr(D.research).forEach(function (x) { if (!x || x.status !== 'open') return; if (nqLive(x)) add(x, 'Meridian'); else if (nqShadow(x)) sh++; });
    arr(D.ictTrades).forEach(function (x) { if (x && x.status === 'open') add(x, 'ICT'); });
    return { list: out.sort(function (a, b) { return (b.o || 0) - (a.o || 0); }), shadow: sh };
  }
  // what waits on the owner now: Coach proposals, live systems the decay monitor calls decaying, flagged ICT filters, robustness
  // changes on a live system, data-feed trouble, and the pauses the Coach would make (your "No pauses" rule keeps them trading)
  // the data check's summary in one plain line: how many cTrader files stopped, how many others have a fault (23 Dec 2026: Home said "Data feeds bad")
  function feedWords(H) {
    var m = /^Council data files: (.+)$/.exec(String(H.summary || '').trim()), all = m ? m[1].split(', ') : [], ct = all.filter(function (x) { return /^cTrader/.test(x); }).length, o = all.length - ct;
    if (!ct || /[.;]/.test(m[1].replace(/\.json/g, ''))) return 'Data feeds ' + (H.status === 'bad' ? 'bad' : 'shaky');
    return 'cTrader data has stopped updating (' + ct + (ct === 1 ? ' file)' : ' files)') + (o ? '; ' + o + ' other data file' + (o === 1 ? ' has' : 's have') + ' a problem' : '');
  }
  function decisions(D, now, rc) {
    D = D || {}; var out = [], co = D.coach || {};
    arr(co.proposals).filter(function (p) { return p && p.setup && (ASK.test(p.kind) || (p.kind === 'stability' && p.flag)); }).forEach(function (p) {
      out.push({ k: 'coach', tone: 'you', title: p.label || (p.kind + ' ' + p.setup), detail: [p.n ? p.n + ' replay trades' + (num(p.exp) ? ', ' + fR(p.exp) + ' a trade' : '') : '', p.h1 && p.h2 ? 'halves ' + fR(p.h1.exp) + ' / ' + fR(p.h2.exp) : '', p.why || ''].filter(Boolean).join(' · '), href: '#council/systems', act: 'OK or reject it under Systems' });
    });
    arr(co.decay && co.decay.systems).filter(function (s) { return s && s.live && s.status === 'decaying'; }).forEach(function (s) {
      out.push({ k: 'decay', tone: 'bad', title: s.name + ' is decaying', detail: arr(s.why).join('; '), act: 'Keep it, move it to shadow or retire it: the monitor changes nothing.' });
    });
    arr(co.ictWatch).filter(function (w) { return w && w.flag; }).forEach(function (w) { out.push({ k: 'ict', tone: 'you', title: w.label || 'ICT filter ' + w.value, detail: w.why || '', href: '#council/systems', act: 'Adopt the filter or leave the A-rule as it is.' }); });
    var seen = {}; arr(rc).filter(function (c) { return c && /^live/.test(c.status) && !seen[c.id] && (seen[c.id] = 1); }).forEach(function (c) { out.push({ k: 'robust', tone: c.to === 'robust' ? 'you' : 'warn', title: c.name + ': ' + c.was + ' → ' + c.to, detail: arr(c.why).join('; '), act: 'A live system’s evidence changed grade.' }); });
    // the forward record of the live book (coach.json forward, council/forward.mjs): ONE line, only when a stop line of the proposed
    // protocol (adopted 12 Nov 2026, decision 43) is crossed or an execution check fails
    // 6 Dec 2026 (round 12): each execution check of the protocol (council/forward.mjs, E1-E5) in words, its code after it
    var EXN = { E1: 'a demo copy without a stop', E2: 'too many missed demo copies', E3: 'demo fills worse than paper', E4: 'financing above the cost model', E5: 'trades on the demo account that our copier did not place' };
    var FW = co.forward; if (FW && Array.isArray(FW.alerts) && FW.alerts.length) { var fs = arr(FW.stops).filter(function (x) { return x && x.state === 'crossed'; }).map(function (x) { return x.id; }), fe = arr(FW.exec && FW.exec.checks).filter(function (x) { return x && x.state === 'fail'; }).map(function (x) { return x.id; });
      out.push({ k: 'forward', tone: 'bad', title: 'Forward book: ' + [fs.length ? 'stop line ' + fs.join(', ') + ' crossed' : '', fe.length ? 'the last 30 days show ' + fe.map(function (id) { return EXN[id] || 'a failed execution check (' + id + ')'; }).join('; ') : ''].filter(Boolean).join(', '), detail: FW.alerts.join(' '), href: '#council/systems', act: fs.length ? 'By the protocol you adopted (decision 43) the book goes back to a paper shadow; no open trade is closed. Putting it back is your decision.' : 'Reported only (protocol adopted 12 Nov 2026, decision 43): nothing was changed.' }); }
    // the trade review (council/trade-review.mjs, research/trade-review.json, 17 Nov 2026): its STRONG proposals only (30+ trades,
    // |t| >= 2, a split surviving Holm), at most three; each one is a question for a pre-registered study, never a change made
    var TRV = D.tradeReview; arr(TRV && TRV.proposals).filter(function (p) { return p && p.strong && p.evidence; }).slice(0, 3).forEach(function (p) {
      var e = p.evidence; out.push({ k: 'review', tone: 'you', title: 'Trade review: ' + p.change, detail: [e.n + ' trades, ' + fR(e.mean) + ' a trade, t ' + (num(e.t) ? e.t.toFixed(2) : '—') + (e.holm === true ? ', survives Holm' : ''), p.why || '', e.warning || '', 'Test first: ' + (p.test && p.test.question || '') + ' ' + (p.test ? p.test.data + ', ' + p.test.split : '')].filter(Boolean).join(' · '), href: '#council/trades', act: 'A proposal from the trade review: pre-register a test, or leave it. Nothing was changed.' });
    });
    var H = D.health; if (H && (H.status === 'bad' || H.status === 'warn')) out.push({ k: 'data', tone: H.status === 'bad' ? 'bad' : 'warn', title: feedWords(H), detail: H.summary || '', act: 'Check the Data chip on the Overview.' });
    var wp = (D.config && D.config.wouldPause) || {}, P = Object.keys(wp).filter(function (k) { var t = Date.parse(wp[k] && wp[k].at) / 1000; return num(t) && now - t <= WEEK; });
    // 6 Dec 2026: while the council is Obsidian (item 66) its own setups open no new trade, so a pause the Coach would make is no
    // decision for the owner: the item is left out (Home counts this list as "things wait on you"). Display only.
    var COB = !!(D.config && D.config.councilObsidian && D.config.councilObsidian.on === true);
    if (P.length && D.config && D.config.noPause && !COB) out.push({ k: 'pause', tone: 'warn', title: 'The Coach would pause ' + P.length + ' setup' + (P.length > 1 ? 's or markets' : ' or market'), detail: P.map(function (k) { return k + ': ' + wp[k].why; }).join('; '), act: 'Your “No pauses” rule keeps them trading; nothing to do unless you want a pause.' });
    return out;
  }
  // the studies that landed in [from, to) by the research ledger (council-data research/ledger.json, council/research-ledger.mjs:
  // `first` = when it landed on main, else its built date), newest first
  function studies(ledger, from, to) {
    return arr(ledger && ledger.rows).map(function (r) { var t = Date.parse(r && (r.first || (r.built ? r.built + 'T00:00:00Z' : ''))) / 1000; return num(t) && r.topic ? { r: r, t: t } : null; })
      .filter(function (x) { return x && x.t >= from && x.t < to; }).sort(function (a, b) { return b.t - a.t; }).map(function (x) { return x.r; });
  }
  function fR(v, d) { return num(v) ? (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + Math.abs(v).toFixed(d == null ? 2 : d) + 'R' : '—'; }
  // Obsidian's forward trades closed in the week (window.MS_OBS_CLOSED, #ms-obs-js): count, won, lost, total before costs
  function obsWeek(L, from, to) { if (!Array.isArray(L)) return null; var o = { n: 0, w: 0, l: 0, R: 0 };
    L.forEach(function (x) { if (!(x.closed >= from && x.closed < to)) return; o.n++; o.R += x.R; if (x.R > 0.004) o.w++; else if (x.R < -0.004) o.l++; }); return o; }
  W.MS_WEEK = { obsWeek: obsWeek, DAY: DAY, WEEK: WEEK, ICT_COST_PTS: ICT_COST_PTS, weekOf: weekOf, records: records, tally: tally, build: build, weeks: weeks, rules: rules, robustMap: robustMap, robustChanges: robustChanges, changeLog: changeLog, robustWeek: robustWeek, decayWeek: decayWeek, decayCount: decayCount, openNow: openNow, decisions: decisions, studies: studies, merNet: merNet, ictNet: ictNet };
  if (typeof document === 'undefined' || !document.getElementById) return;

  // ─── page ───
  var R = document.documentElement, pane = document.getElementById('ms-cp-week');
  if (!pane || R.dataset.mode !== 'admin') return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var trim = function (s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
  var dU = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  var dmU = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  var yU = new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone: 'UTC' });
  var hmU = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });
  var when = function (t) { return num(t) ? dU.format(new Date(t * 1000)) + ' ' + hmU.format(new Date(t * 1000)) : ''; };
  var chev = '<svg class="wk-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var ICO = { coach: '<path d="M12 3v3m0 12v3M3 12h3m12 0h3M6 6l2 2m8 8 2 2M6 18l2-2m8-8 2-2"/><circle cx="12" cy="12" r="3"/>', decay: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>',
    ict: '<path d="M4 6h16M7 12h10M10 18h4"/>', robust: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>', data: '<path d="M12 9v4m0 4h.01"/><path d="M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>' };
  var ico = function (k, tone) { return '<span class="wk-ico ' + (tone || '') + '" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICO[k] || ICO.coach) + '</svg></span>'; };
  var pxF = function (v, x) { if (!num(v)) return '—'; var d = x && num(x.dec) ? x.dec : Math.abs(v) >= 1000 ? 2 : Math.abs(v) >= 10 ? 2 : 4; return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var plural = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  // 6 Dec 2026 (round 12): won and lost in words; the council's own desk (stored as 'Meridian', the site's first name) shown as the Council
  var wl = function (o) { return (o.w || 0) + ' won, ' + (o.l || 0) + ' lost'; };
  var dN = function (d) { return d === 'Meridian' ? 'Council' : d; };
  var GL = { live: 'Live', shadow: 'Shadow', research: 'Research' };
  var VL = { robust: 'good', fragile: 'warn', 'not proven': 'mute' };
  var DL = { healthy: 'good', watch: 'warn', decaying: 'bad' };

  var st = { wk: null, g: 'live', a: 'all', open: {}, rlAll: false, stAll: false, all: null, extra: null, extraAt: 0, loading: null, lastRender: 0 };
  try { var s0 = JSON.parse(localStorage.getItem('msWeekRpt') || '{}'); if (s0 && /^(live|shadow|research)$/.test(s0.g)) st.g = s0.g; if (s0 && /^(all|you|coach|fix)$/.test(s0.a)) st.a = s0.a; } catch (e) {}
  var save = function () { try { localStorage.setItem('msWeekRpt', JSON.stringify({ g: st.g, a: st.a })); } catch (e) {} };
  // a deep link to one week: #council/week/2026-11-02 (any day of that week)
  (function () { var m = /^#council\/week\/(\d{4}-\d{2}-\d{2})/.exec(location.hash); if (m) { var t = Date.parse(m[1] + 'T12:00:00Z') / 1000; if (num(t)) st.wk = weekOf(t); } })();

  // per-viewer robustness baseline (only until the council has written the shared record digest.json): the last verdicts this browser saw
  function localRobust(map) {
    var o = null; try { o = JSON.parse(localStorage.getItem('msWeekRobust') || 'null'); } catch (e) {}
    var same = function (a, b) { return !!a && !!b && JSON.stringify(a) === JSON.stringify(b); };
    if (!o || !o.map) { o = { at: Date.now(), map: map }; }
    else if (!same(o.map, map)) { o = { at: Date.now(), map: map, prev: o.map, prevAt: o.at }; }
    try { localStorage.setItem('msWeekRobust', JSON.stringify(o)); } catch (e) {}
    return o.prev ? { map: o.prev, at: o.prevAt, src: 'local' } : null;
  }

  function data() {
    var C = W.MS_COUNCIL || {}, X = st.extra || {};
    return { trades: C.trades, research: C.research, config: C.config, coach: C.coach, snap: C.snap, health: C.health,
      ictReplay: X.ictReplay, ictTrades: X.ictTrades, ictShadow: X.ictShadow, ictSnap: X.ictSnap, robust: X.robust, macro: X.macro, digest: X.digest, ledger: X.ledger, tradeReview: X.tradeReview };
  }

  // ─── header + tiles ───
  function renderHead(B, D, rng, now) {
    var cur = weekOf(now), wk = st.wk;
    $('ms-wk-title').textContent = wk === cur ? 'This week' : wk === cur - WEEK ? 'Last week' : 'Week of ' + dmU.format(new Date(wk * 1000));
    var end = new Date((wk + WEEK - DAY) * 1000);
    $('ms-wk-range').textContent = dU.format(new Date(wk * 1000)) + ' – ' + dU.format(end) + ' ' + yU.format(end) + ' · UTC';
    $('ms-wk-prev').disabled = wk <= rng.first; $('ms-wk-next').disabled = wk >= rng.last; $('ms-wk-today').hidden = wk === cur;
    var pills = [];
    var at = W.MS_COUNCIL && W.MS_COUNCIL.at; if (at) pills.push('<li class="wk-pill ok"><i></i>Council read ' + esc(hmU.format(new Date(at))) + ' UTC</li>');
    pills.push('<li class="wk-pill">Paper only</li>');
    var dg = D.digest; if (dg && dg.sent && dg.sent.at) pills.push('<li class="wk-pill">Last digest ' + esc(dU.format(new Date(dg.sent.at))) + '</li>');
    var f = D.macro; if (wk === cur && f && f.regime && f.regime.label) pills.push('<li class="wk-pill tag" title="Macro strategist regime, ' + esc(when(Date.parse(f.at) / 1000)) + ' UTC">Macro: ' + esc(trim(f.regime.label, 90)) + '</li>');
    $('ms-wk-pills').innerHTML = pills.join('');
    var nR = rules(D.config, D.coach, B.from, B.to), cnt = { you: 0, coach: 0, fix: 0 }; nR.forEach(function (r) { cnt[r.who]++; });
    var tile = function (lbl, v, sub, isR) { var d = isR && num(v) && Math.abs(v) >= 0.005 ? '<i class="dir ' + (v > 0 ? 'up' : 'dn') + '" aria-hidden="true"></i>' : '';
      return '<div class="wk-tile"><small>' + lbl + '</small><b>' + d + (isR ? fR(v) : esc(v)) + '</b><span>' + sub + '</span></div>'; };
    var t1 = B.merLive, t2 = B.ictA, t3 = B.books.shadow;
    // 6 Dec 2026 (round 12): "4 won, 3 lost", not "4W 3L"; the council's own desk is named the Council, not by its first name
    // 23 Dec 2026: what the council trades since 4 Dec is Obsidian: its forward record leads for an account that may see it (null otherwise);
    // the shadow book, stopped on 3 Dec, gives up its tile and stays in "Paper P&L by system"
    var ob = obsWeek(W.MS_OBS_CLOSED, B.from, B.to);
    $('ms-wk-tiles').innerHTML = (ob ? tile('Obsidian X, before costs', ob.R, ob.n ? plural(ob.n, 'trade') + ' · ' + wl(ob) : 'no closed trades', true) : '') + tile(ob ? 'Older council systems, after costs' : 'Live book, after costs', t1.n ? t1.net : 0, t1.n ? plural(t1.n, 'trade') + ' · ' + wl(t1) + ' · before costs ' + fR(t1.R) : 'no closed trades', true)
      + tile('ICT desk A-setups, after costs', t2.n ? t2.net : 0, t2.n ? plural(t2.n, 'trade') + ' · ' + wl(t2) + (t2.rp ? ' · ' + (t2.rp === t2.n ? 'desk replay' : t2.rp + ' replay') : '') : 'no closed trades', true)
      + (ob ? '' : tile('Shadow book, after costs', t3.n ? t3.net : 0, t3.n ? plural(t3.n, 'trade') + ' · ' + wl(t3) : 'no closed trades', true))
      + tile('Rule changes', String(nR.length), nR.length ? 'you ' + cnt.you + ' · Coach ' + cnt.coach + (cnt.fix ? ' · fixes ' + cnt.fix : '') : 'none this week', false);
    try { var pk = function (t) { return { n: t.n, net: t.n ? t.net : 0, w: t.w, l: t.l, rp: t.rp || 0 }; }; W.MS_WEEK_NOW = { title: $('ms-wk-title').textContent, live: pk(t1), ict: pk(t2), shadow: pk(t3), rules: nR.length }; document.dispatchEvent(new CustomEvent('ms:week')); } catch (e) {}   // the simple phone view's one sentence (#ms-ps-js)
  }

  // ─── P&L by system ───
  function renderPnl(B) {
    ['live', 'shadow', 'research'].forEach(function (g) { $('ms-wk-n-' + g).textContent = B.books[g].n || ''; });
    pane.querySelectorAll('#ms-wk-seg [data-g]').forEach(function (b) { var on = b.dataset.g === st.g; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    var rows = B.rows.filter(function (r) { return r.grp === st.g; }), bk = B.books[st.g], el = $('ms-wk-bars');
    if (!rows.length) {
      var pre = B.firstMer && B.to <= B.firstMer;
      el.innerHTML = '<li><p class="wk-empty">No closed ' + GL[st.g].toLowerCase() + ' trades this week.' + (pre ? ' The council’s trade record starts ' + esc(dU.format(new Date(B.firstMer * 1000))) + '; earlier weeks show the ICT desk’s replay only.' : '') + '</p></li>';
      $('ms-wk-tot').innerHTML = ''; $('ms-wk-cost').textContent = ''; return;
    }
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.net); }).concat([0.5]));
    el.innerHTML = rows.map(function (r) {
      var w = Math.abs(r.net) / mx * 50, id = 'ms-wk-x-' + r.key.replace(/[^a-z0-9]+/gi, '-'), open = !!st.open[r.key];
      var sub = plural(r.n, 'trade') + ' · ' + wl(r) + (r.desk === 'ICT' && r.rp ? (r.rp === r.n ? ' · replay' : ' · ' + r.rp + ' replay') : '');
      var L = r.list.slice().reverse(), shown = L.slice(0, 12);
      var x = '<div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '><p>Gross <b>' + fR(r.R) + '</b>' + (r.ck ? ', costs <b>' + fR(-r.cost) + '</b>, net <b>' + fR(r.net) + '</b>' : ' · no cost on record, so net = gross') + '. ' + esc(dN(r.desk)) + (r.grp === 'live' ? ' live paper' : r.grp === 'shadow' ? ' shadow book' : ' research paper') + '.</p>'
        + '<ul class="wk-tl">' + shown.map(function (t) { return '<li><span>' + esc(when(t.t)) + ' · <b>' + esc(t.mk) + '</b> ' + esc(t.side || '') + (t.src === 'replay' ? ' · replay' : '') + '</span><span class="' + (t.net > 0.004 ? 'pos' : t.net < -0.004 ? 'neg' : '') + '">' + fR(t.net) + '</span></li>'; }).join('') + '</ul>'
        + (L.length > shown.length ? '<p>+' + (L.length - shown.length) + ' earlier trades this week.</p>' : '') + '</div>';
      return '<li><button type="button" class="wk-row" data-row="' + esc(r.key) + '" aria-expanded="' + open + '" aria-controls="' + id + '" aria-label="' + esc(r.name + ': ' + fR(r.net) + ' net over ' + plural(r.n, 'trade')) + '">'
        + '<span class="wk-nm"><b>' + esc(r.name) + '</b><small>' + esc(sub) + '</small></span>'
        + '<span class="wk-trk" aria-hidden="true"><i class="' + (r.net >= 0 ? 'up' : 'dn') + '" style="width:' + w.toFixed(1) + '%"></i></span>'
        + '<span class="wk-val">' + fR(r.net) + (r.ck ? '' : '<small>gross</small>') + '</span></button>' + x + '</li>';
    }).join('');
    $('ms-wk-tot').innerHTML = GL[st.g] + ' total after costs <b class="' + (bk.net > 0.004 ? 'pos' : bk.net < -0.004 ? 'neg' : '') + '">' + fR(bk.net) + '</b> over ' + plural(bk.n, 'trade') + ' (' + bk.w + ' won, ' + bk.l + ' lost; gross ' + fR(bk.R) + ').';
    $('ms-wk-cost').innerHTML = 'Bars share one scale, gains right of the line, losses left. Costs: the council’s recorded spread and slippage per trade, and overnight financing on gold buys closed since 11 Nov 2026' + (st.g !== 'research' ? '; ICT a CME micro round trip (1 tick spread, fees, 1 tick slippage)' : '') + (bk.ck ? '' : '; rows marked <b>gross</b> have no cost on record') + '. Tap a system for its trades.';
  }

  // ─── best and worst ───
  function noteOf(r) {
    var x = r.x || {}, P = [], pm = x.pm || {};
    if (r.desk === 'ICT') {
      P.push('<b>' + esc(x.model || 'ICT signal') + '</b>' + (x.grade && x.grade.letter ? ', grade ' + esc(x.grade.letter) : '') + (x.feat && x.feat.session ? ', ' + esc(x.feat.session) + ' session' : '') + (x.feat && x.feat.bias ? ', ' + esc(x.feat.bias) + ' the daily bias' : '') + (x.feat && x.feat.zone ? ', in ' + esc(x.feat.zone) : '') + (r.src === 'replay' ? ' · desk replay' : ' · forward paper') + '.');
      P.push('Entry ' + pxF(x.entry) + ', stop ' + pxF(x.stop0 != null ? x.stop0 : x.stop) + (x.exit ? ', out on ' + esc(String(x.exit).replace(/-/g, ' ')) : '') + (num(x.exitPx) ? ' at ' + pxF(x.exitPx) : '') + (num(x.size) && x.size !== 1 ? ', size ' + x.size : '') + '.');
    } else {
      if (x.note) P.push(esc(trim(x.note, 420)));
      if (pm.title) P.push('<b>' + esc(pm.title) + '.</b> ' + esc(pm.detail || '') + (pm.lesson ? ' Lesson: ' + esc(pm.lesson) : ''));
      P.push('Entry ' + pxF(x.entry, x) + ', stop ' + pxF(x.stop0 != null ? x.stop0 : x.stop, x) + (num(x.t1) && !(x.rr >= 99) ? ', target ' + pxF(x.t1, x) : '') + (x.exitKind ? ', out on ' + esc(x.exitKind) : x.exit ? ', out: ' + esc(x.exit) : '') + (num(x.mfe) ? '. Best +' + x.mfe.toFixed(2) + 'R, worst −' + Math.abs(x.mae || 0).toFixed(2) + 'R while open' : '') + '.');
    }
    P.push('Opened ' + esc(when(r.o)) + ', closed ' + esc(when(r.t)) + ' UTC. Gross ' + fR(r.R) + (r.ck ? ', costs ' + fR(-r.cost) + ', net ' + fR(r.net) : ', no cost on record') + '.');
    return P.map(function (p) { return '<p>' + p + '</p>'; }).join('');
  }
  function tradeItem(r, i, tag) {
    var id = 'ms-wk-t-' + tag + i, k = 't:' + r.id, open = !!st.open[k];
    return '<li><button type="button" class="wk-it" data-open="' + esc(k) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span class="t"><b>' + esc(r.mk) + ' ' + esc(r.side || '') + ' · ' + esc(r.name) + '</b><small>' + esc(when(r.t)) + ' UTC' + (r.src === 'replay' ? ' · replay' : '') + '</small></span>'
      + '<span class="v ' + (r.net > 0 ? 'pos' : 'neg') + '">' + fR(r.net) + '</span>' + chev + '</button><div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '>' + noteOf(r) + '</div></li>';
  }
  function renderBw(B) {
    var b = B.best[st.g], w = B.worst[st.g]; $('ms-wk-bw-for').textContent = GL[st.g] + ' book, after costs';
    if (!b.length && !w.length) { $('ms-wk-bw').innerHTML = '<p class="wk-empty">No closed ' + GL[st.g].toLowerCase() + ' trades this week.</p>'; return; }
    $('ms-wk-bw').innerHTML = '<div class="wk-sub">Best</div>' + (b.length ? '<ul class="wk-list">' + b.map(function (r, i) { return tradeItem(r, i, 'b'); }).join('') + '</ul>' : '<p class="wk-empty">No winning trade.</p>')
      + '<div class="wk-sub">Worst</div>' + (w.length ? '<ul class="wk-list">' + w.map(function (r, i) { return tradeItem(r, i, 'w'); }).join('') + '</ul>' : '<p class="wk-empty">No losing trade.</p>');
  }

  // ─── rule changes ───
  var WHO = { you: ['You', 'you'], coach: ['Coach', ''], fix: ['Fix', 'mute'] };
  var BY = { 'coach-stats': 'Coach, live stats', 'coach-backtest': 'Coach, 30-day replay', 'coach-ai': 'Coach, AI review', 'coach-guard': 'Coach, live guard', system: 'System', repair: 'Record repair', user: 'You' };
  function renderRules(D, B) {
    var L = rules(D.config, D.coach, B.from, B.to), c = { all: L.length, you: 0, coach: 0, fix: 0 }; L.forEach(function (r) { c[r.who]++; });
    Object.keys(c).forEach(function (k) { $('ms-wk-rn-' + k).textContent = c[k] || ''; });
    pane.querySelectorAll('#ms-wk-rseg [data-a]').forEach(function (b) { var on = b.dataset.a === st.a; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    var S = st.a === 'all' ? L : L.filter(function (r) { return r.who === st.a; }), lim = st.rlAll ? S.length : 8;
    if (!S.length) { $('ms-wk-rl').innerHTML = '<p class="wk-empty">' + (L.length ? 'None by ' + (st.a === 'you' ? 'you' : st.a === 'coach' ? 'the Coach' : 'repairs') + ' this week.' : 'No rule changed this week.') + '</p>'; return; }
    $('ms-wk-rl').innerHTML = '<ul class="wk-list">' + S.slice(0, lim).map(function (r, i) {
      var id = 'ms-wk-r-' + i, k = 'r:' + r.t + ':' + r.change.slice(0, 40), open = !!st.open[k], short = trim(r.change, 110), wl = WHO[r.who];
      return '<li><button type="button" class="wk-it" data-open="' + esc(k) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span class="t"><b>' + esc(short) + '</b><small><span class="wk-st ' + wl[1] + '">' + wl[0] + '</span> ' + esc(when(r.t)) + ' UTC</small></span><span class="v"></span>' + chev + '</button>'
        + '<div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '>' + (short !== r.change ? '<p><b>Change.</b> ' + esc(r.change) + '</p>' : '') + '<p><b>Why.</b> ' + esc(r.why || 'No reason recorded.') + '</p>'
        + '<p>By ' + esc(BY[r.by] || r.by) + (r.before && num(r.before.n) ? '. Before the change: ' + r.before.n + ' trades at ' + fR(r.before.exp) + ' a trade' : '') + (r.due ? '. Its 30-day check is due ' + esc(dU.format(new Date(r.due))) : '') + '.</p></div></li>';
    }).join('') + '</ul>' + (S.length > lim ? '<button type="button" class="wk-more" data-more="rules">Show all ' + S.length + '</button>' : '');
  }

  // ─── now: decisions, open positions, edge decay, robustness ───
  function renderDec(D, rc, now) {
    var L = decisions(D, now, rc);
    try { W.MS_WEEK_DEC = L.length; document.dispatchEvent(new CustomEvent('ms:week')); } catch (e) {}
    if (!L.length) { $('ms-wk-dec').innerHTML = '<p class="wk-clear"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>Nothing waiting on you.</p>'; return; }
    $('ms-wk-dec').innerHTML = '<ul class="wk-list">' + L.map(function (d, i) {
      var id = 'ms-wk-d-' + i, k = 'd:' + d.k + ':' + d.title.slice(0, 40), open = !!st.open[k];
      return '<li><button type="button" class="wk-it" data-open="' + esc(k) + '" aria-expanded="' + open + '" aria-controls="' + id + '">' + ico(d.k, d.tone) + '<span class="t"><b>' + esc(d.title) + '</b><small>' + esc(d.act || '') + '</small></span>' + chev + '</button>'
        + '<div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '>' + (d.detail ? '<p>' + esc(d.detail) + '</p>' : '') + (d.href ? '<p><a href="' + esc(d.href) + '">Open it →</a></p>' : '') + '</div></li>';
    }).join('') + '</ul>';
  }
  function renderOpen(D) {
    var O = openNow(D), L = O.list, el = $('ms-wk-open');
    var known = L.filter(function (p) { return p.R != null; }), tot = r2(known.reduce(function (s, p) { return s + p.R; }, 0));
    el.innerHTML = (L.length ? '<div class="wk-chips"><span class="wk-chip"><b>' + L.length + '</b> live</span>' + (known.length ? '<span class="wk-chip">floating <b class="' + (tot > 0 ? 'pos' : tot < 0 ? 'neg' : '') + '">' + fR(tot) + '</b></span>' : '') + '</div><ul class="wk-list">' + L.map(function (p, i) {
      var id = 'ms-wk-o-' + i, k = 'o:' + (p.x.id || i), open = !!st.open[k], x = p.x;
      return '<li><button type="button" class="wk-it" data-open="' + esc(k) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span class="t"><b>' + esc(p.mk) + ' ' + esc(p.side || '') + ' · ' + esc(p.sys) + '</b><small>' + esc(dN(p.desk)) + (p.pend ? ' · order waiting' : ' · opened ' + esc(when(p.o))) + '</small></span>'
        + '<span class="v ' + (p.R > 0 ? 'pos' : p.R < 0 ? 'neg' : '') + '">' + (p.pend ? 'pending' : fR(p.R)) + '</span>' + chev + '</button>'
        + '<div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '><p>Entry ' + pxF(x.entry, x) + ', stop ' + pxF(x.stop, x) + (num(x.t1) && !(x.rr >= 99) ? ', target ' + pxF(x.t1, x) : '') + (num(p.px) ? '; last price ' + pxF(p.px, x) : '') + '.</p>' + (x.note ? '<p>' + esc(trim(x.note, 360)) + '</p>' : '') + '</div></li>';
    }).join('') + '</ul>' : '<p class="wk-empty">No live position open.</p>')
      + '<p class="wk-foot">' + (O.shadow ? '<b>' + O.shadow + '</b> shadow positions are open as well (not counted). ' : '') + 'Floating R uses the last price the council recorded.</p>';
  }
  // 6 Dec 2026: a council system that records no new trade says so (config.systemsOff since 3 Dec; every council system once
  // config.councilObsidian is on, item 66); the monitor's status is then about its record up to the stop. Display only.
  function stopTxt(cfg, s) { cfg = cfg || {}; var off = arr(cfg.systemsOff), co = cfg.councilObsidian || {};
    if (off.indexOf(s.id) >= 0) return ' · stopped 3 Dec 2026';
    if (co.on === true && s.desk === 'Meridian') { var d = Date.parse(co.from); return ' · stopped' + (num(d) ? ' ' + dmU.format(new Date(d)) + ' ' + new Date(d).getUTCFullYear() : ''); }
    return ''; }
  // the robustness audit's "live (paper)" claims of a stopped council system say when it stopped (6 Dec 2026); ICT runs on
  var OFFN = { 'NQ New York open run': 'nq-open', 'Gold H4 trendline': 'gtl', 'Mosha BO': 'mosha-bo', 'Mosha cycle': 'mcycle', 'Gold momentum pullback': 'gmp', 'Gold trend fast': 'gtrend5' };
  function robStat(cfg, c) { var s = String(c.status || ''), nm = String(c.name || c.id || ''); if (!/^live/.test(s) || /^ICT/.test(nm)) return s;
    var id = Object.keys(OFFN).filter(function (n) { return nm.indexOf(n) === 0; }).map(function (n) { return OFFN[n]; })[0] || '';
    var t = stopTxt(cfg, { id: id, desk: 'Meridian' }); return t ? t.replace(/^ · /, '') + ' (was ' + s.replace(/ \(([^()]*)\)$/, ' on $1') + ')' : s; }
  function renderDecay(D, B) {
    var Dc = D.coach && D.coach.decay, el = $('ms-wk-decay'), dc = decayWeek(Dc, D.digest, B.from, B.to, st.wk === weekOf(Date.now() / 1000));
    if (!Dc || !arr(Dc.systems).length) { el.innerHTML = '<p class="wk-empty">' + (Dc && Dc.error ? 'Edge-decay monitor: ' + esc(Dc.error) : 'No edge-decay reading yet: the Coach writes one every 6 hours.') + '</p>'; return; }
    if (Dc.at) $('ms-wk-decay-at').textContent = 'Now · ' + dmU.format(new Date(Dc.at)) + ' ' + hmU.format(new Date(Dc.at));
    var S = arr(Dc.systems).slice().sort(function (a, b) { return (a.live === b.live ? 0 : a.live ? -1 : 1) || ({ decaying: 0, watch: 1, healthy: 2 }[a.status] - { decaying: 0, watch: 1, healthy: 2 }[b.status]); });
    // systems that take no new trade are folded and not counted: their verdict is about an old record (23 Dec 2026)
    var run = S.filter(function (s) { return !stopTxt(D.config, s); }), old = S.filter(function (s) { return !!stopTxt(D.config, s); }), c = decayCount(run);
    var item = function (s, i) {
      var id = 'ms-wk-dc-' + i, k = 'dc:' + s.id, open = !!st.open[k], r = s.roll || {}, stt = s.few ? 'mute' : DL[s.status] || '';
      return '<li><button type="button" class="wk-it" data-open="' + esc(k) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span class="t"><b>' + esc(s.name) + '</b><small><span class="wk-st ' + stt + '">' + (s.few ? 'Too few' : esc(s.status.charAt(0).toUpperCase() + s.status.slice(1))) + '</span> ' + esc(dN(s.desk || '')) + (s.live ? '' : ' · shadow') + stopTxt(D.config, s) + '</small></span>'
        + '<span class="v">' + (r.n ? fR(r.exp) + '<small style="display:block;font:500 12px var(--sans);color:var(--ink-faint)">a trade, last ' + r.n + '</small>' : '') + '</span>' + chev + '</button>'
        + '<div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '><p>' + esc(arr(s.why).join('; ')) + '</p>' + (num(s.ref) ? '<p>Backtest ' + fR(s.ref) + ' a trade' + (s.fwd && s.fwd.n ? '; forward ' + s.fwd.n + ' trades at ' + fR(s.fwd.exp) : '') + '.</p>' : '') + '</div></li>';
    };
    el.innerHTML = '<div class="wk-chips"><span class="wk-chip"><b>' + c.healthy + '</b> healthy</span><span class="wk-chip"><b>' + c.watch + '</b> on watch</span><span class="wk-chip"><b class="' + (c.decaying ? 'neg' : '') + '">' + c.decaying + '</b> decaying</span>' + (c.few ? '<span class="wk-chip"><b>' + c.few + '</b> too few to judge</span>' : '') + (c.shadow ? '<span class="wk-chip" title="A shadow system the monitor calls decaying or on watch: listed below, never counted as live"><b>' + c.shadow + '</b> shadow flagged</span>' : '') + '</div>' + (run.length ? '<ul class="wk-list">' + run.map(item).join('') + '</ul>' : '<p class="wk-empty">No system of the council takes new trades now.</p>')
      + (old.length ? '<details class="wk-old"' + (st.decOld ? ' open' : '') + '><summary>' + old.length + ' stopped system' + (old.length === 1 ? '' : 's') + ', record kept</summary><ul class="wk-list">' + old.map(function (s, i) { return item(s, run.length + i); }).join('') + '</ul></details>' : '') + changesBlock(dc, D.digest, 'decay') + '<p class="wk-foot">Status only: the monitor never changes a rule. A live system marked decaying lands in “Decisions waiting on you”.</p>';
    var od = el.querySelector('.wk-old'); if (od) od.addEventListener('toggle', function () { st.decOld = od.open; });
  }
  // "Changes this week" of a verdict card from the shared record (digest.json); without the record only the current week can be
  // judged, against the verdicts this browser last saw (localStorage), and past weeks say so
  function changesBlock(L, dg, kind, local) {
    var cur = st.wk === weekOf(Date.now() / 1000), since = dg && dg.since ? Date.parse(dg.since) / 1000 : NaN, before = num(since) && since >= st.wk + WEEK;
    var head = '<div class="wk-sub">Changes ' + (cur ? 'this week' : 'that week') + (dg && Array.isArray(dg.changes) ? '' : local ? ' since you last looked' + (local.at ? ', ' + esc(dU.format(new Date(local.at))) : '') : '') + '</div>';
    var item = function (c, i) { var id = 'ms-wk-ch-' + kind + i, k = 'ch:' + kind + ':' + c.id + ':' + (c.t || 'now'), open = !!st.open[k], cls = kind === 'decay' ? DL : VL;
      return '<li><button type="button" class="wk-it" data-open="' + esc(k) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span class="t"><b>' + esc(c.name) + '</b><small><span class="wk-st ' + (cls[c.was] || '') + '">' + esc(c.was) + '</span> → <span class="wk-st ' + (cls[c.to] || '') + '">' + esc(c.to) + '</span> ' + esc(c.t ? when(c.t) + ' UTC' : 'just now') + (c.status ? ' · ' + esc(c.status) : c.live === false ? ' · shadow' : '') + '</small></span><span class="v"></span>' + chev + '</button>'
        + '<div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '><p>' + esc(arr(c.why).join('; ') || 'No reasons recorded now.') + '</p></div></li>'; };
    var empty = !dg || !Array.isArray(dg.changes) ? (cur ? (local ? 'No verdict changed.' : 'Verdicts recorded now in this browser; changes show from your next visit. The council writes the shared record (digest.json) from its next round.') : 'Not tracked: the council had not started the shared verdict record (digest.json).')
      : before ? 'Not tracked that week: the shared record starts ' + esc(dU.format(new Date(since * 1000))) + '.' : 'No verdict changed.';
    return head + (L.length ? '<ul class="wk-list">' + L.map(item).join('') + '</ul>' : '<p class="wk-empty">' + empty + '</p>');
  }
  // rc: the week's verdict changes (robustWeek from the shared record; else robustChanges against this browser's last look, `local`)
  function renderRob(D, rc, local) {
    var J = D.robust, el = $('ms-wk-rob');
    if (!J || !arr(J.claims).length) { el.innerHTML = '<p class="wk-empty">No robustness audit yet: it appears after the next weekly audit.</p>'; return; }
    if (J.at) $('ms-wk-rob-at').textContent = 'Now · ' + dmU.format(new Date(J.at));
    var C = arr(J.claims), cnt = {}; C.forEach(function (c) { cnt[c.verdict] = (cnt[c.verdict] || 0) + 1; });
    var item = function (c, i, tag) { var id = 'ms-wk-rb-' + tag + i, k = 'rb:' + c.id, open = !!st.open[k];
      return '<li><button type="button" class="wk-it" data-open="' + esc(k) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span class="t"><b>' + esc(c.name || c.id) + '</b><small>' + (c.was ? '<span class="wk-st ' + (VL[c.was] || '') + '">' + esc(c.was) + '</span> → ' : '') + '<span class="wk-st ' + (VL[c.verdict || c.to] || '') + '">' + esc(c.verdict || c.to) + '</span> ' + esc(robStat(D.config, c)) + '</small></span><span class="v"></span>' + chev + '</button>'
        + '<div class="wk-x" id="' + id + '"' + (open ? '' : ' hidden') + '><p>' + esc(arr(c.why).join('; ') || 'No reasons recorded.') + '</p>' + (c.claim ? '<p>Claim: ' + esc(c.claim) + '</p>' : '') + '</div></li>'; };
    var live = C.filter(function (c) { return /^live/.test(c.status || ''); }), nStop = live.filter(function (c) { return robStat(D.config, c) !== String(c.status || ''); }).length, rest = C.filter(function (c) { return !/^live/.test(c.status || ''); });
    el.innerHTML = '<div class="wk-chips">' + ['robust', 'fragile', 'not proven'].map(function (v) { return '<span class="wk-chip"><b>' + (cnt[v] || 0) + '</b> ' + v + '</span>'; }).join('') + '</div>'
      + changesBlock(rc, D.digest, 'robust', local)
      + (live.length ? '<details class="wk-all"><summary>' + (nStop ? 'Systems the audit lists as live (' + live.length + ', ' + nStop + ' since stopped)' : 'Live systems (' + live.length + ')') + '</summary><ul class="wk-list">' + live.map(function (c, i) { return item(c, i, 'l'); }).join('') + '</ul></details>' : '')
      + (rest.length ? '<details class="wk-all"><summary>Shadow, research and Coach claims (' + rest.length + ')</summary><ul class="wk-list">' + rest.map(function (c, i) { return item(c, i, 'o'); }).join('') + '</ul></details>' : '')
      + '<p class="wk-foot">Bar: ' + esc(J.bar ? (J.bar.minN || 30) + '+ trades, out-of-sample t ≥ ' + (J.bar.oosT || 2) + ', survives the multiple-testing count' : 'see research/robustness.md') + '. Every live edge so far is regime-bound.</p>';
  }
  // ─── studies: the research ledger's rows for this week, each a link to its Edge lab row ───
  var SV = { pass: 'good', inc: 'warn', fail: '' }, SL = { pass: 'Pass', inc: 'Inconclusive', fail: 'Fail' };   // the Edge lab's classes (research/edge/verdict.mjs)
  function renderStudies(D, B) {
    var Lg = D.ledger, el = $('ms-wk-studies'), sub = $('ms-wk-st-for');
    if (!Lg || !arr(Lg.rows).length) { sub.textContent = ''; el.innerHTML = '<p class="wk-empty">No studies landed yet: the council lists each new study here as it is published.</p>'; return; }
    var S = studies(Lg, B.from, B.to), c = {}; S.forEach(function (r) { c[r.verdict] = (c[r.verdict] || 0) + 1; });
    sub.textContent = S.length + (S.length === 1 ? ' study' : ' studies') + ' this week';
    if (!S.length) { el.innerHTML = '<p class="wk-empty">No study landed this week.</p><p class="wk-foot">All ' + Lg.rows.length + ' studies, with their numbers, are in the <a href="edge-lab.html">Edge lab</a>.</p>'; return; }
    var lim = st.stAll ? S.length : 8;
    el.innerHTML = '<div class="wk-chips">' + ['pass', 'inc', 'fail'].filter(function (k) { return c[k]; }).map(function (k) { return '<span class="wk-chip"><b>' + c[k] + '</b> ' + SL[k].toLowerCase() + '</span>'; }).join('') + '</div><ul class="wk-list">'
      + S.slice(0, lim).map(function (r) {
        var t = Date.parse(r.first || r.built + 'T00:00:00Z') / 1000, v = SL[r.verdict] ? r.verdict : 'inc';
        return '<li><a class="wk-it wk-study" href="edge-lab.html#' + encodeURIComponent(r.topic) + '" aria-label="' + esc(r.name + ': ' + SL[v] + '. Open it in the Edge lab') + '"><span class="t"><b>' + esc(r.name) + '</b><small class="wk-hl">' + esc(trim(r.headline || '', 150)) + '</small>'
          + '<small><span class="wk-st ' + SV[v] + '">' + SL[v] + '</span> ' + esc(arr(r.systems).join(', ')) + (num(t) ? ' · ' + esc(dU.format(new Date(t * 1000))) : '') + (r.pr ? ' · #' + esc(r.pr) : '') + '</small></span><span class="v wk-go" aria-hidden="true">→</span></a></li>';
      }).join('') + '</ul>' + (S.length > lim ? '<button type="button" class="wk-more" data-more="studies">Show all ' + S.length + '</button>' : '')
      + '<p class="wk-foot">Paper research, each verdict in the study’s own words (its RESULT.md). Tap one for its numbers in the Edge lab. A pass becomes at most a paper shadow stream or a proposal: your call.</p>';
  }

  // ─── render ───
  function render() {
    if (pane.hidden || !W.MS_COUNCIL || !W.MS_COUNCIL.at) return;
    var D = data(), now = Date.now() / 1000;
    st.all = records(D);
    var rng = weeks(st.all, now); if (st.wk == null) st.wk = rng.last; st.wk = Math.max(rng.first, Math.min(rng.last, st.wk));
    var B = build(D, st.wk, st.all);
    // the week's robustness changes: from the shared record (digest.json) when the council has written it; until then only this
    // week, against the verdicts this browser last saw (localStorage msWeekRobust)
    var cur = st.wk === weekOf(now), dg = D.digest, local = null, rc = [];
    if (dg && Array.isArray(dg.changes)) rc = robustWeek(D.robust, dg, B.from, B.to, cur);
    else if (D.robust) { local = localRobust(robustMap(D.robust)); if (cur && local) rc = robustChanges(D.robust, local.map); }
    pane.classList.toggle('wk-busy', !st.extra);
    var safe = function (f) { try { return f(); } catch (e) { if (W.console) console.warn('week report', e); } };
    safe(function () { renderHead(B, D, rng, now); });
    safe(function () { renderPnl(B); });
    safe(function () { renderBw(B); });
    safe(function () { renderRules(D, B); });
    safe(function () { renderRob(D, rc, local); });
    safe(function () { renderDec(D, rc, now); });
    safe(function () { renderOpen(D); });
    safe(function () { renderDecay(D, B); });
    safe(function () { renderStudies(D, B); });
    st.lastRender = Date.now();
  }
  function go(wk) { st.wk = wk; st.open = {}; st.rlAll = false; st.stAll = false; render(); }

  // ─── interaction ───
  pane.addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.closest('#ms-wk-prev')) { go(st.wk - WEEK); return; }
    if (t.closest('#ms-wk-next')) { go(st.wk + WEEK); return; }
    if (t.closest('#ms-wk-today')) { go(weekOf(Date.now() / 1000)); return; }
    var g = t.closest('#ms-wk-seg [data-g]'); if (g) { st.g = g.dataset.g; save(); render(); return; }
    var a = t.closest('#ms-wk-rseg [data-a]'); if (a) { st.a = a.dataset.a; st.rlAll = false; save(); render(); return; }
    if (t.closest('[data-more="rules"]')) { st.rlAll = true; render(); return; }
    if (t.closest('[data-more="studies"]')) { st.stAll = true; render(); return; }
    var b = t.closest('button[aria-controls][data-row], button[aria-controls][data-open]');
    if (b) { var k = b.dataset.row || b.dataset.open, x = $(b.getAttribute('aria-controls')), open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open)); if (x) x.hidden = !open; if (open) st.open[k] = 1; else delete st.open[k]; hideTip(); }
  });
  pane.addEventListener('keydown', function (ev) {   // arrow keys move along each segmented control (tab pattern)
    var g = ev.target.closest('.wk-seg'); if (!g || ['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(ev.key) < 0) return;
    var bs = Array.prototype.slice.call(g.querySelectorAll('button')), i = bs.indexOf(document.activeElement); if (i < 0) return;
    var j = ev.key === 'Home' ? 0 : ev.key === 'End' ? bs.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
    ev.preventDefault(); bs[j].click(); var nb = g.querySelectorAll('button')[j]; if (nb) nb.focus();
  });
  // hover / focus readout on a P&L bar (the same numbers are in the row and its opened list)
  var tip = $('ms-wk-tip');
  function hideTip() { if (tip) tip.hidden = true; }
  function showTip(row, x, y) {
    if (!tip || !st.all) return; var r = build(data(), st.wk, st.all).rows.filter(function (q) { return q.key === row.dataset.row; })[0]; if (!r) return hideTip();
    tip.textContent = ''; var s = document.createElement('strong'); s.textContent = fR(r.net) + (r.ck ? ' net' : ' gross'); tip.appendChild(s);
    [r.name, plural(r.n, 'trade') + ', ' + r.w + ' won, ' + r.l + ' lost', 'Gross ' + fR(r.R) + (r.ck ? ' · costs ' + fR(-r.cost) : ' · no cost on record')].forEach(function (l) { var d = document.createElement('div'); d.textContent = l; tip.appendChild(d); });
    tip.hidden = false; var w = tip.offsetWidth, h = tip.offsetHeight, vw = window.innerWidth;
    tip.style.left = Math.max(8, Math.min(vw - w - 8, x - w / 2)) + 'px'; tip.style.top = Math.max(8, y - h - 14) + 'px';
  }
  pane.addEventListener('pointermove', function (ev) { if (ev.pointerType !== 'mouse') return; var row = ev.target.closest('.wk-row'); if (!row) return hideTip(); showTip(row, ev.clientX, ev.clientY); });
  pane.addEventListener('pointerleave', hideTip);
  pane.addEventListener('focusin', function (ev) { var row = ev.target.closest && ev.target.closest('.wk-row'); if (!row || !row.matches(':focus-visible')) return hideTip(); var b = row.getBoundingClientRect(); showTip(row, b.left + b.width / 2, b.top); });
  pane.addEventListener('focusout', hideTip);
  window.addEventListener('scroll', hideTip, { passive: true });

  // ─── data ───
  function loadExtra() {
    if (st.extra && Date.now() - st.extraAt < 5 * 60e3) return Promise.resolve(st.extra);
    if (st.loading) return st.loading;
    var get = function (f) { return W.msData.json(f); };   // one request per file, shared between the panes (window.msData)
    st.loading = Promise.all([get('ict/replay.json'), get('ict/trades.json'), get('ict/shadow.json'), get('ict/snapshot.json'), get('research/robustness.json'), get('macro/forecast.json'), get('digest.json'), get('research/ledger.json'), get('research/trade-review.json')]).then(function (a) {
      st.extra = { ictReplay: a[0], ictTrades: a[1], ictShadow: a[2], ictSnap: a[3], robust: a[4], macro: a[5], digest: a[6], ledger: a[7], tradeReview: a[8] }; st.extraAt = Date.now(); st.loading = null; return st.extra; });
    return st.loading;
  }
  function show() { if (pane.hidden) return; render(); loadExtra().then(render); }
  new MutationObserver(function () { if (!pane.hidden) show(); else hideTip(); }).observe(pane, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('ms:council', function () { if (!pane.hidden) show(); }); document.addEventListener('ms:obs', function () { if (!pane.hidden) show(); });
  setTimeout(show, 0);
})(window);
