// ICT desk helpers (9 Nov): pure functions behind the #ict view, kept apart so tests/ict-desk.test.mjs runs them without a page.
// Every time on the desk is New York time (the clock, the sessions, the calendar days, the signal times and the chart's axis), so
// a reviewer in another zone reads the same day and hour as the tracker. Nothing here changes the ICT rules: it only reads records.
(function (W) {
  var NY = 'America/New_York', HOLD = 36, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var fmt = {}, F = function (k, o) { return fmt[k] || (fmt[k] = new Intl.DateTimeFormat(k.indexOf('ca') === 0 ? 'en-CA' : 'en-GB', Object.assign({ timeZone: NY }, o))); };
  var parts = function (t) { var o = {}; F('en-p', { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t * 1000)).forEach(function (p) { o[p.type] = p.value; }); return o; };
  var num = function (v) { return typeof v === 'number' && isFinite(v) ? v : null; };
  // NY calendar day 'YYYY-MM-DD' (the P&L calendar's day; before 9 Nov it was the browser's own day, so a Friday close showed on
  // Saturday east of New York)
  function nyDay(t) { return F('ca-d', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t * 1000)); }
  // '9 Nov 20:00' (with the weekday: 'Sun 9 Nov 20:00'), New York
  function nyTime(t, wd) { if (num(t) == null) return '—'; var p = parts(t); return (wd ? p.weekday + ' ' : '') + (+p.day) + ' ' + MON[+p.month - 1] + ' ' + p.hour + ':' + p.minute; }
  function nyHM(t) { var p = parts(t); return p.hour + ':' + p.minute; }
  // CME hours of the desk's futures (weekly close Fri 17:00 - Sun 18:00 ET, the 17:00-18:00 daily halt). Holidays are not known
  // here (ict/calendar.mjs is server-side), so a time left that crosses one reads an hour or a day early: shown as "about".
  function openHour(t) { var p = parts(t), h = +p.hour % 24, d = p.weekday;
    if (h === 17) return false; if (d === 'Sat') return false; if (d === 'Fri' && h >= 17) return false; if (d === 'Sun' && h < 18) return false; return true; }
  // the record as the desk draws it: missing feat / grade / short never throw (older or partial records), side and numbers checked
  function norm(x) {
    if (!x || typeof x !== 'object' || !x.id || !x.market) return null;
    var y = Object.assign({}, x);
    y.feat = x.feat && typeof x.feat === 'object' ? x.feat : {};
    y.grade = x.grade && typeof x.grade === 'object' ? x.grade : {};
    y.side = x.side === 'sell' ? 'sell' : x.side === 'buy' ? 'buy' : null;
    y.short = x.short || String(x.market).toUpperCase();
    y.label = x.label || y.short;
    y.signalAt = num(x.signalAt) != null ? x.signalAt : num(x.opened);
    y.opened = num(x.opened) != null ? x.opened : y.signalAt;
    y.R = num(x.R); y.closed = num(x.closed) || null;
    return y.side && y.signalAt != null ? y : null;
  }
  // floating R per unit at a price: null when there is no usable price, entry or risk (a missing snapshot price used to read
  // (null - entry) / r0, a huge loss, or NaN)
  function liveR(x, price) {
    if (!x || x.status !== 'open') return null;
    var p = num(price), e = num(x.entry), r0 = num(x.r0); if (p == null || e == null || r0 == null || r0 <= 0) return null;
    return ((x.side === 'buy' ? 1 : -1) * (p - e)) / r0;
  }
  // floating R as the desk books it: per unit x size (closed records store R x size, tracker §25 / §27), so open and closed match
  function liveRs(x, price) { var r = liveR(x, price); return r == null ? null : r * (num(x.size) || 1); }
  // time exit (skill §21): out at the close of the 36th closed H1 candle from the signal. h1 = the tracker's closed candles
  // ([time, o, h, l, c], ict/bars.json); hours after its last candle are counted on the CME clock. -> { held, left, endAt }
  function holdLeft(x, h1, now, H) {
    H = H || HOLD; var t0 = x && num(x.signalAt); if (t0 == null || num(now) == null) return null;
    var B = Array.isArray(h1) ? h1.filter(function (b) { return b && b[0] >= t0 && b[0] + 3600 <= now; }) : [];
    var held = B.length, t = B.length ? B[B.length - 1][0] + 3600 : Math.floor(t0 / 3600) * 3600, end = null, guard = 0;
    for (; t + 3600 <= now && held < H && guard < 2000; t += 3600, guard++) if (openHour(t)) held++;   // closed since the feed's last candle
    if (held >= H) return { held: H, left: 0, endAt: null };
    var n = held; for (guard = 0; guard < 2000; t += 3600, guard++) if (openHour(t)) { n++; if (n >= H) { end = t + 3600; break; } }
    return { held: held, left: H - held, endAt: end };
  }
  // summary of closed records: n, wins, win rate, total, expectancy (R / trade), average win / loss, profit factor, max drawdown
  // (peak to trough of the running total, in close order)
  // ONE booked outcome (11 Nov, Fred's audit), the same rule as ict/replay.mjs outcomeOf and the connector: a closed record is a
  // win, a loss or break-even by the sign of its stored per-unit R (Rraw, else R); sizing and display rounding never change it; a
  // record with no close is open and is never counted as booked. Near-flat (|per-unit R| <= NEAR_FLAT) is a research label only.
  var NEAR_FLAT = 0.05;
  function unitR(x) { return num(x && x.Rraw) != null ? x.Rraw : num(x && x.R); }
  function booked(x) { return !!x && x.status !== 'open' && unitR(x) != null && (!!x.closed || x.status === 'win' || x.status === 'loss' || x.status === 'be'); }
  function outcome(x) { if (!booked(x)) return 'open'; var r = unitR(x); return r > 0 ? 'win' : r < 0 ? 'loss' : 'be'; }
  function nearFlat(x) { return booked(x) && Math.abs(unitR(x)) <= NEAR_FLAT; }
  // an unresolved replay record as of the last candle the replay processed: per-unit R there (never against a newer price)
  function markR(x) { return x && x.replay && x.status === 'open' && num(x.markR) != null ? x.markR : null; }
  // the two executions of one signal: the live tracker's <id> and the replay's <id>-r
  function twinId(id) { id = String(id); return /-r$/.test(id) ? id.replace(/-r$/, '') : id + '-r'; }
  // whose execution a desk note belongs to: its key says it (a replay id ends in -r). A note whose recorded fill sits nearer the
  // OTHER execution's entry is flagged for a look (it may have been written while reading the other one).
  function reviewExec(id, rv, own, other) {
    var ex = (rv && rv.exec) || (/-r$/.test(String(id)) ? 'replay' : 'live'), f = rv && num(rv.fill), check = false;
    if (f != null && own && other && num(own.entry) != null && num(other.entry) != null && Math.abs(f - other.entry) < Math.abs(f - own.entry)) check = true;
    return { exec: ex, check: check };
  }
  function stats(L, f) {
    var byOutcome = !f;   // the default view counts wins and losses by the booked outcome; a custom value (R2, own R) by its sign
    f = f || function (x) { return x.R; };
    var A = (L || []).filter(function (x) { return x && num(f(x)) != null; }).slice().sort(function (a, b) { return (a.closed || 0) - (b.closed || 0); });
    var n = A.length, w = 0, l = 0, gw = 0, gl = 0, tot = 0, pk = 0, dd = 0;
    var be = 0, nf = 0;
    A.forEach(function (x) { var r = f(x), k = byOutcome && booked(x) ? outcome(x) : r > 0 ? 'win' : r < 0 ? 'loss' : 'be'; tot += r; if (k === 'win') w++; else if (k === 'loss') l++; else be++; if (byOutcome && nearFlat(x)) nf++;
      if (r > 0) gw += r; else if (r < 0) gl -= r; pk = Math.max(pk, tot); dd = Math.max(dd, pk - tot); });
    return { n: n, w: w, l: l, be: be, nearFlat: nf, wr: n ? w / n : null, tot: tot, exp: n ? tot / n : null, avgW: w ? gw / w : null, avgL: l ? -gl / l : null, pf: gl > 0 ? gw / gl : (gw > 0 ? Infinity : null), dd: dd };
  }
  // fixed orders for the breakdown rows (grades best first, sessions in the order of the day); unknown keys after, by sample size
  var ORDER = { grade: ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C', 'n/a'], session: ['Asia', 'London', 'NY AM', 'NY PM', 'Close', 'n/a'], tier: ['A+', 'A-setup', 'Other'] };
  function groupBy(L, key, order) {
    var g = {}; (L || []).forEach(function (x) { var k = key(x); if (k == null || k === '') k = 'n/a'; (g[k] = g[k] || []).push(x); });
    var O = ORDER[order] || [];
    return Object.keys(g).map(function (k) { return { k: k, L: g[k], s: stats(g[k]) }; }).sort(function (a, b) {
      var ia = O.indexOf(a.k), ib = O.indexOf(b.k); if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); return b.s.n - a.s.n; });
  }
  // the same instant as New York wall time read as UTC: the signal chart's axis (Lightweight Charts draws UTC) shows ET this way.
  // DST changes fall on Sunday 02:00 ET, inside the weekly close, so candle times stay in order.
  function nyShift(t) { var p = parts(t); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) / 1000 + (t % 60); }
  // the A-setup rule of the record's market, item by item (display only: the tracker's `aset` / `aplus` stay the verdict).
  // ok: true / false, or null when an older record lacks the field. Index futures: skill §14 / §20 / §22 / §23 / §25, sized §27,
  // A+ §17; gold (§26): buys with a 0.3-0.75x ATR stop, size 1, no A+ tier.
  function checklist(x) {
    var f = (x && x.feat) || {}, g = (x && x.grade) || {}, a = num(f.atrR), gold = x && x.market === 'gc', I = [];
    var has = function (v) { return v !== undefined && v !== null; }, add = function (grp, t, ok) { I.push({ grp: grp, t: t, ok: ok }); };
    add('model', 'Liquidity swept (H1 swing)', true); add('model', 'Inversion within 6 H1 candles', true);
    var band = a == null ? null : a >= 0.3 && a < 0.75;
    if (gold) {
      add('rule', 'Buy (the gold rule takes buys only)', x.side === 'buy');
      add('rule', 'Stop 0.3-0.75x the daily ATR' + (a != null ? ' (' + a.toFixed(2) + 'x)' : ''), band);
    } else {
      add('rule', 'Against the daily bias', has(f.bias) ? f.bias === 'against' : null);
      add('rule', 'Grade B+ or better (7/10+)', has(g.total) ? g.total >= 7 : null);
      var tight = a != null && a >= 0.15 && a < 0.3;
      if (tight) add('rule', 'Tight stop (' + a.toFixed(2) + 'x ATR): A+ quality needed, half size', has(f.body) ? f.body >= 0.6 && f.session !== 'NY PM' : null);
      else add('rule', 'Stop 0.3-0.75x the daily ATR' + (a != null ? ' (' + a.toFixed(2) + 'x)' : ''), band == null ? null : band);
      add('plus', 'Strong inversion body (60%+)', has(f.body) ? f.body >= 0.6 : null);
      add('plus', 'Not the NY afternoon (12-16 ET)', has(f.session) ? f.session !== 'NY PM' : null);
      var room = num(x.dol) != null && num(x.entry) != null && x.r0 > 0 ? ((x.side === 'buy' ? 1 : -1) * (x.dol - x.entry)) / x.r0 : null;
      add('plus', 'Room to the draw on liquidity 2R+ (1.5x size)' + (room != null ? ' (' + room.toFixed(1) + 'R)' : ''), room == null ? null : room >= 2);
    }
    add('info', 'Internal level untouched', has(x && x.valid) ? !!x.valid : null);
    if (has(f.htfFvg)) add('info', 'Sweep into a ' + f.htfFvg + ' FVG', true);
    if (has(f.cc) && f.cc !== 0) add('info', 'Daily candle closure ' + (f.cc > 0 ? 'agrees' : 'against'), f.cc > 0);
    var rule = I.filter(function (q) { return q.grp === 'rule'; });
    // every rule item passes but the tracker did not mark an A-setup: the jobs-report morning filter (skill §23, server calendar)
    if (!gold && x && x.aset === false && rule.every(function (q) { return q.ok === true; })) add('rule', 'Not a jobs-report morning', false);
    return I;
  }
  W.MS_ICT = { NY: NY, HOLD: HOLD, nyShift: nyShift, checklist: checklist, nyDay: nyDay, nyTime: nyTime, nyHM: nyHM, openHour: openHour, norm: norm, liveR: liveR, liveRs: liveRs, holdLeft: holdLeft, outcome: outcome, booked: booked, nearFlat: nearFlat, NEAR_FLAT: NEAR_FLAT, unitR: unitR, markR: markR, twinId: twinId, reviewExec: reviewExec, stats: stats, groupBy: groupBy, ORDER: ORDER };
})(window);
