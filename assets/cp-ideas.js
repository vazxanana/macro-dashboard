/* Charts Pro, "Explore" (23 Dec 2026, owner: "Gimme more ideas think out of the box", then "Do all"): honest odds of a break or a zone, your own
   past trades at a moment like this one ("your ghost"), a famous day replayed with its headlines, words that move the chart, and a soft light when the
   market is unusually fast or quiet. Loaded when it is first opened (assets/charts-pro.js, exploreHost). Display only: no order, nothing here
   is sent anywhere, and the switches stay on this device (localStorage "cp-ideas"). The live room and the clip are in assets/cp-live.js and
   assets/cp-story.js. The arithmetic is pure and tested by tests/cp-ideas.test.mjs.
   window.CPI = { mount(host), open(anchor), paint(chart), tick() } */
(function (root) {
  'use strict';
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const sd = (a) => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };
  const median = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
  const range = (B, i) => (i ? Math.max(B[i].high, B[i - 1].close) - Math.min(B[i].low, B[i - 1].close) : B[i].high - B[i].low);
  function atrs(B, n = 14) { const out = []; let s = 0; for (let i = 0; i < B.length; i++) { s += range(B, i); if (i >= n) s -= range(B, i - n); out.push(s / Math.min(n, i + 1)); } return out; }

  // ---- honest odds ----
  // one trade in R before costs: from `entry` with `stop` on side `dir`, target `rr` times the risk, `hold` candles from i. The stop is read first when a candle
  // holds both; a candle that opens beyond the stop is out at that open, as in the desk's own study. null = it has not finished on these candles, so it is not counted
  function trade(B, i, entry, stop, dir, rr, hold, touch) {
    const risk = (entry - stop) * dir; if (!(risk > 0)) return null; const goal = entry + dir * rr * risk;
    for (let j = i; j < B.length && j < i + hold; j++) { const b = B[j]; if (j > i && (b.open - stop) * dir < 0) return (b.open - entry) * dir / risk; if (dir > 0 ? b.low <= stop : b.high >= stop) return -1; if (!(touch && j === i) && (dir > 0 ? b.high >= goal : b.low <= goal)) return rr; }
    return i + hold <= B.length ? (B[i + hold - 1].close - entry) * dir / risk : null;
  }
  // every break followed at the next candle's open: stop 1.5 usual candles away, target twice the risk, 48 candles (the rules of research/edge/structure-map)
  function breakOdds(B, events, o = {}) {
    const A = atrs(B), out = { bo: [], ch: [] };
    for (const e of events) { const i = e.breakIdx + 1; if (i >= B.length || e.breakIdx < 14) continue; const p = B[i].open, r = trade(B, i, p, p - e.dir * 1.5 * A[e.breakIdx], e.dir, o.rr || 2, o.hold || 48); if (r != null) out[e.structure ? 'ch' : 'bo'].push(r); }
    return { bo: sums(out.bo, o.rr), ch: sums(out.ch, o.rr) };
  }
  // the first touch of every zone: in at its near edge, out beyond its far edge, target twice the risk, 48 candles
  function zoneOdds(B, zones, o = {}) {
    const A = atrs(B), R = [];
    for (const z of zones) { const i = z.touchIdx; if (i == null || i < 14) continue; const edge = z.dir > 0 ? z.hi : z.lo, far = z.dir > 0 ? z.lo : z.hi; if (z.hi - z.lo < 0.2 * A[i]) continue;
      const p = z.dir > 0 ? Math.min(edge, B[i].open) : Math.max(edge, B[i].open), r = trade(B, i, p, far - z.dir * 0.1 * A[i], z.dir, o.rr || 2, o.hold || 48, true); if (r != null) R.push(r); }
    return sums(R, o.rr);
  }
  // won = reached the target; the spread of the average is two standard errors
  function sums(R, rr = 2) { const n = R.length, s = sd(R), m = mean(R); return { n, won: n ? R.filter((r) => r >= rr).length / n : null, need: 1 / (1 + rr), mean: m, half: s == null ? null : 2 * s / Math.sqrt(n) }; }
  function oddsWord(r) {
    if (!r || r.n < 30) return ['few', r && r.n ? `Only ${r.n} on these candles` : 'None finished on these candles', 'Fewer than 30 is too few to say anything.'];
    if (r.half == null || Math.abs(r.mean) <= r.half) return ['flat', 'No better than a coin flip', 'The average result cannot be told from nothing, and the spread still has to be paid.'];
    if (r.mean < 0) return ['bad', 'It lost more than it made', 'Following it blindly lost money on these candles, before the spread.'];
    return ['good', 'It did better than a coin flip here', 'On these candles only, and before the spread. One good stretch is not proof: try another market or timeframe before you believe it.'];
  }
  // the desk's own large test of the same rule (research/edge/structure-map/RESULT.md, 1 Dec 2026: gold, Nasdaq, USD/JPY, USD/CAD, M5 to H4, 2025-26); a test keeps these equal to its result.json
  const STUDY = { bo: { n: 41681, before: -0.019, after: -0.093 }, ch: { n: 45826, before: -0.017, after: -0.091 } };

  // ---- your ghost ----
  // the member's own trades in this market whose L closes before the entry had the shape of the last L closes now
  function ghosts(B, T, at, o = {}) {
    const L = o.L || 30, h = o.h || 24, min = o.min || 0.8, n = B.length, out = []; if (n < L * 2) return { hits: [], tried: 0 };
    const shape = (e) => { const x = []; for (let j = e - L + 1; j <= e; j++) x.push(B[j].close); const m = mean(x), s = sd(x); return s ? x.map((v) => (v - m) / s) : null; }, now = shape(n - 1), A = atrs(B); let tried = 0; if (!now) return { hits: [], tried };
    for (const t of T) { if (t.open == null) continue; const i = at(t.open); if (i == null || i - 1 < L - 1 || i > n - L) continue; tried++; const s = shape(i - 1); if (!s) continue; let r = 0; for (let j = 0; j < L; j++) r += s[j] * now[j]; r /= L - 1; if (r < min) continue;
      const e = i - 1, path = []; for (let j = 0; j <= h && e + j < n; j++) path.push((B[e + j].close - B[e].close) / (A[e] || 1)); out.push({ t, r, i, path, won: t.net != null ? t.net > 0 : t.R != null ? t.R > 0 : null }); }
    out.sort((a, b) => b.r - a.r); return { hits: out, tried, won: out.filter((x) => x.won === true).length, lost: out.filter((x) => x.won === false).length, atr: A[n - 1] };
  }

  // ---- mood light ----
  // the last three closed candles against a usual candle of the same hour (of all of them from four hours up); quiet, usual or fast
  function mood(B, sec, now) {
    const C = B.filter((b) => b.time + sec <= now); if (C.length < 60 || now - (C[C.length - 1].time + sec) > Math.max(3 * sec, 900)) return null;
    const hr = (t) => Math.floor(t / 3600) % 24, n = C.length, k = hr(C[n - 1].time), old = [], same = []; for (let i = 1; i < n - 3; i++) { const v = range(C, i); old.push(v); if (hr(C[i].time) === k) same.push(v); }
    const u = median(sec <= 3600 && same.length >= 12 ? same : old), x = mean([n - 3, n - 2, n - 1].map((i) => range(C, i))); if (!(u > 0)) return null; const r = x / u; return { r, k: r >= 2 ? 'fast' : r <= 0.5 ? 'quiet' : 'usual' };
  }

  // ---- big days ---- times in UTC; the minute of each main move was checked against the candles themselves
  const DAYS = [
    { id: 'covid', k: 'nas100', day: '2020-03-12', from: '08:00', t: 'The Covid crash', s: 'Stocks fall about 10% in a day', L: [['08:00', 'Overnight the US announced a stop to most travel from Europe. The day before, the WHO called Covid-19 a pandemic.'], ['12:45', 'The European Central Bank keeps its rate unchanged. Traders had hoped for a cut.'], ['13:35', 'US shares fall 7% in the first minutes. Trading stops for 15 minutes.'], ['17:00', 'The New York Fed offers banks up to $1.5 trillion in short loans. Price jumps, and the jump does not last.']] },
    { id: 'vaccine', k: 'xau', day: '2020-11-09', from: '09:00', t: 'The vaccine Monday', s: 'Gold drops about $90', L: [['09:00', 'Joe Biden was called the winner of the US election on Saturday. Gold is near $1,960.'], ['11:45', 'Pfizer and BioNTech: their Covid-19 vaccine was more than 90% effective in a first look at the trial.'], ['14:30', 'US shares open sharply higher. Money leaves gold.']] },
    { id: 'ukraine', k: 'xau', day: '2022-02-24', from: '01:00', t: 'The invasion of Ukraine', s: 'Gold runs to $1,974, then gives it all back', L: [['02:50', 'Russia\'s president announces a military operation. Explosions are heard in Ukrainian cities.'], ['14:30', 'US shares open lower, then turn. Gold has already passed its high of the day.'], ['18:40', 'The US president announces sanctions on Russian banks. Oil and gas payments are left out.']] },
    { id: 'cpi-hot', k: 'nas100', day: '2022-09-13', from: '10:00', t: 'The hot inflation report', s: 'Nasdaq drops more than 5%', L: [['12:30', 'US inflation for August: 8.3% over the year. 8.1% was expected.'], ['13:30', 'US shares open and keep falling. A larger Fed rise is now expected the week after.']] },
    { id: 'fed-turn', k: 'nas100', day: '2022-11-02', from: '15:00', t: 'The Fed takes it back', s: 'Up on the statement, down on the words', L: [['18:00', 'The Fed raises its rate by 0.75 points. The statement hints at smaller steps, and price jumps.'], ['18:30', 'The Fed chair speaks: rates will end higher than thought before, and a pause is very premature.']] },
    { id: 'cpi-soft', k: 'nas100', day: '2022-11-10', from: '11:00', t: 'The soft inflation report', s: 'Nasdaq\'s best day in over two years', L: [['13:30', 'US inflation for October: 7.7% over the year. 7.9% was expected.'], ['14:30', 'US shares open far higher and keep climbing.']] },
    { id: 'svb', k: 'xau', day: '2023-03-10', from: '11:00', t: 'A bank fails', s: 'Gold climbs as Silicon Valley Bank closes', L: [['13:30', 'US jobs report: 311,000 new jobs in February, more than expected. Unemployment rises to 3.6%.'], ['16:45', 'US regulators close Silicon Valley Bank, the largest bank failure since 2008.']] },
    { id: 'yen', k: 'usdjpy', day: '2024-08-05', from: '00:00', t: 'The yen shock', s: 'Japan\'s shares have their worst day since 1987', L: [['00:00', 'Tokyo opens after a weak US jobs report on Friday and a rate rise in Japan the week before.'], ['06:00', 'The Nikkei closes 12.4% lower, its worst day since 1987.'], ['14:00', 'US services survey: 51.4, back to growth. The fear eases and the dollar recovers.']] },
    { id: 'fed-cut', k: 'xau', day: '2024-09-18', from: '15:00', t: 'The big first cut', s: 'Gold hits a record, then falls', L: [['18:00', 'The Fed cuts its rate by 0.50 points, the first cut in four years. Many had expected 0.25.'], ['18:30', 'The Fed chair speaks: nobody should take this as the new pace.']] },
    { id: 'tariffs', k: 'nas100', day: '2025-04-02', from: '17:00', t: 'The tariff evening', s: 'Nasdaq drops hard within minutes', L: [['20:00', 'US shares close. The US president starts to speak about new tariffs.'], ['20:25', 'The table of tariffs is shown: at least 10% on every country, far more on many.']] },
    { id: 'pause', k: 'nas100', day: '2025-04-09', from: '14:00', t: 'The tariff pause', s: 'One of the largest up days ever', L: [['14:00', 'US shares have fallen for days. China has answered with tariffs of its own.'], ['17:18', 'The US president pauses most of the higher tariffs for 90 days, but not for China.']] },
  ];
  const stamp = (day, hm) => Date.parse(day + 'T' + hm + ':00Z') / 1000;

  // ---- talk to the chart ----
  const MARKET = [['gold', 'xau'], ['silver', 'xag'], ['platinum', 'xpt'], ['copper', 'xcu'], ['nasdaq|nas ?(?:100)?|n ?q', 'nas100'], ['s ?(?:&|and|n) ?p(?: 500| five hundred)?|spx', 'spx500'], ['dow(?: jones)?', 'us30'], ['russell', 'us2000'], ['dax', 'de40'], ['footsie|ftse', 'uk100'], ['nikkei', 'jp225'],
    ['brent', 'bco'], ['(?:crude |us )?oil|wti|crude', 'wtico'], ['natural gas', 'natgas'], ['bitcoin|btc', 'btc'], ['ethereum|ether|eth', 'eth'], ['solana', 'sol'], ['ripple|xrp', 'xrp']];
  const CUR = { euro: 'eur', eur: 'eur', pound: 'gbp', sterling: 'gbp', gbp: 'gbp', cable: 'gbpusd', dollar: 'usd', usd: 'usd', yen: 'jpy', jpy: 'jpy', aussie: 'aud', australian: 'aud', aud: 'aud', kiwi: 'nzd', nzd: 'nzd', canadian: 'cad', loonie: 'cad', cad: 'cad', swiss: 'chf', franc: 'chf', chf: 'chf' };
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, fifteen: 15, thirty: 30, fourteen: 14, twenty: 20, fifty: 50, 'two hundred': 200 };
  // what a sentence asks for, as steps in order; [] when nothing in it is known. `more` reads what is not known here (assets/pet-tasks.js)
  function command(said, has, more) {
    let q = ' ' + String(said || '').toLowerCase().replace(/[^a-z0-9&.%/ ]+/g, ' ').replace(/\b(two hundred|one|two|three|four|five|ten|fourteen|fifteen|twenty|thirty|fifty)\b/g, (w) => NUM[w]).replace(/\s+/g, ' ').trim() + ' '; const out = [], take = (re) => { const m = re.exec(q); if (m) q = q.replace(m[0], ' '); return m; };
    if (take(/ (?:exit|stop|leave|end|close)(?: the)? replay | back to live | (?:show|go to) (?:the )?live(?: chart)? /)) return [{ do: 'replay', off: true }];
    const off = / (?:hide|remove|clear|turn off|switch off|no|without) (?:the |all )*(?:structure|mark ?up|markings|zones|breaks) /; if (off.test(q)) { take(off); out.push({ do: 'markup', on: false }); }
    else if (take(/ (?:mark|draw|show|find|read|add)?(?: me| up| out)? ?(?:the |my |market )*(?:structure|mark ?up|breaks and zones|zones|breaks) (?:on it |please )?/)) out.push({ do: 'markup', on: true });
    if (take(/ (?:the |show |what are |honest )*(?:odds|chances) /)) out.push({ do: 'odds' });
    const th = take(/ (light|dark)(?: mode| theme)? /); if (th) out.push({ do: 'theme', v: th[1] });
    if (take(/ zoom in /)) out.push({ do: 'zoom', v: 1 }); if (take(/ zoom out /)) out.push({ do: 'zoom', v: -1 }); if (take(/ (?:go to |back to )?(?:the )?(?:latest|last|newest)(?: candle)? | go to now | fit(?: the chart)? /)) out.push({ do: 'fit' });
    const big = DAYS.find((d) => q.includes(' ' + d.t.toLowerCase().replace(/^(?:the|a) /, '') + ' ')); if (big) return [{ do: 'day', id: big.id }];
    const rest = q.trim(), known = more ? more(rest) : null; if (known && known.length) return [...out.filter((x) => x.do !== 'markup'), ...known, ...out.filter((x) => x.do === 'markup')];
    let k = null, tf = null; const f = take(/ (?:m ?(1|5|15|30)|(1|2|5|10|15|30) ?-?(?:m|min|mins|minutes?)) /), h = !f && take(/ (?:h ?(1|4)|(1|2|4) ?-?(?:h|hr|hours?|hourly)|(hourly)) /); if (f) tf = (f[1] || f[2]) + 'm'; else if (h) tf = (h[1] || h[2] || 1) + 'h'; else if (take(/ (?:daily|day chart|d1|1 day) /)) tf = '1d'; else if (take(/ (?:weekly|w1|1 week) /)) tf = '1w';
    const cs = q.replace(/\//g, ' ').split(' ').flatMap((w) => (CUR[w] ? CUR[w].match(/.{3}/g) : /^[a-z]{6}$/.test(w) && has(w) ? w.match(/.{3}/g) : [])); for (const p of [cs.slice(0, 2), cs.slice(0, 2).reverse()]) if (!k && p.length === 2 && has(p.join(''))) k = p.join('');
    for (const [re, m] of MARKET) if (!k && has(m) && new RegExp(' (?:' + re + ') ').test(q)) k = m;
    if (k || tf) out.unshift({ do: 'charts', list: [{ ...(k ? { k } : {}), ...(tf ? { tf } : {}) }] }); return out;
  }
  const pure = { atrs, trade, breakOdds, zoneOdds, sums, oddsWord, STUDY, ghosts, mood, DAYS, stamp, command };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  // ==================== on the page ====================
  let H = null, SET = {}; try { SET = JSON.parse(localStorage.getItem('cp-ideas') || '{}') || {}; } catch (e) {}
  const keep = () => { try { localStorage.setItem('cp-ideas', JSON.stringify(SET)); } catch (e) {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sg = (v, d = 2) => { if (v == null || !Number.isFinite(v)) return '–'; const x = Math.abs(v).toFixed(d); return (+x ? (v > 0 ? '+' : '−') : '') + x; }, pc = (v) => (v == null ? '–' : Math.round(v * 100) + '%'), big = (n) => n.toLocaleString('en-GB'), cls = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const el = (tag, c, html) => { const d = document.createElement(tag); if (c) d.className = c; if (html != null) d.innerHTML = html; return d; };
  const cell = (c) => H.S.cells[c.i], closedOf = (c) => { const B = H.shown(c), sec = H.tfOf(c).sec; return c.replay ? B : B.filter((b) => b.time + sec <= Date.now() / 1000); };

  // ---- the panel ----
  function open(anchor) {
    const sw = (k, t, s) => `<button type="button" role="switch" aria-checked="${!!SET[k]}" data-sw="${k}"><b>${t}</b><small>${s}</small><i aria-hidden="true"></i></button>`, go = (k, t, s) => `<button type="button" data-go="${k}"><b>${t}</b><small>${s}</small></button>`;
    const P = H.openPop(`<h3>Explore</h3>${go('cotd', 'Chart of the Day', 'One hidden past chart a day. Buy, sell or pass?')}${go('days', 'Big days', 'Live a famous day again, candle by candle, with its headlines')}
      <h4>On this chart</h4>${go('futures', 'Two futures', 'Your stop or your target: which came first?')}${go('twin', 'Chart twin', 'Draw a shape and find when price really did it')}${sw('traps', 'Trap spotter', 'Where stops probably rest, and how often price came back')}${sw('odds', 'Honest odds', 'Tap a break or a zone: how often did it work?')}${H.guest ? '' : sw('ghost', 'Your ghost', 'Your own past trades, when the chart looks like one of them')}${sw('mood', 'Mood light', 'The edges glow when the market is fast or quiet')}
      <h4>Do it for me</h4>${go('talk', 'Talk to the chart', '“Gold, 15 minutes, mark the structure”')}${go('story', 'Make a clip of today', '15 seconds, upright, ready to post')}
      ${H.guest ? '' : `<h4>Together</h4>${go('live', 'Live room', H.user === 'owner' ? 'Members watch your chart move and hear you' : 'Watch the desk\'s chart move, with sound')}`}${H.user === 'owner' ? go('embed', 'Gold chart for a website', 'A line of code that shows your chart elsewhere') : ''}`, anchor, 'menu exp');
    P.setAttribute('aria-label', 'Explore');
    P.onclick = (e) => { const s = e.target.closest('[data-sw]'), g = e.target.closest('[data-go]'); if (s) { const k = s.dataset.sw; toggle(k, !SET[k]); s.setAttribute('aria-checked', !!SET[k]); return; } if (!g) return; const k = g.dataset.go;
      panel(k, anchor); };
  }
  function panel(k, anchor) {
      if (k === 'cotd') { location.href = '/challenge'; return; } if (k === 'days') days(anchor); else if (k === 'talk') talk(anchor); else if (k === 'embed') embed(anchor); else if (k === 'twin') lens((M) => M.openTwin(anchor)); else if (k === 'futures') lens((M) => M.openFutures(anchor)); else if (k === 'story') H.need('cp-story', 'CPStory').then((M) => M && M.open(H, anchor)); else if (k === 'live') H.need('cp-live', 'CPLive').then((M) => M && M.open(H, anchor));
  }
  // the trap spotter, the twin and two futures (assets/cp-lens.js)
  const lens = (f) => H.need('cp-lens', 'CPLens').then((M) => { if (M) { M.mount(H); f(M); } });
  function toggle(k, on) {
    SET[k] = on; keep(); if (k === 'traps') { lens((M) => M.traps(!!SET.traps)); if (on) H.note('Tap a name at the right of the chart to see how often it was a trap.'); } if (k === 'mood') light(); if (k === 'ghost' && on) H.trades(); H.repaint();
    if (on && k === 'odds') H.note(H.guest && cell(H.act()).k !== 'xau' ? 'Without an account the odds work on gold.' : 'Tap a dot on the chart to see its odds.');
    if (on && k === 'ghost') H.trades().then((T) => { const n = (T || []).filter((t) => t.open != null).length; if (!n) H.note('No trades with an opening time yet. Add your trades to the Journal on the desk first.'); });
    if (on && k === 'mood') { const m = moodNow(); H.note(!m ? 'This market is closed or has too few candles, so the light is off for now.' : `Right now: ${m.r.toFixed(1)} times a usual candle${m.k === 'usual' ? ', so no light' : ''}.`); }
  }

  // ---- odds on the chart: a dot on each recent break and zone; a tap says how such things ended on all the candles loaded ----
  const READ = new Map();
  function read(c) {
    const B = closedOf(c), k = c.key + '|' + B.length + '|' + (B.length ? B[B.length - 1].time : 0) + (c.replay ? 'r' : ''); const was = READ.get(c.i); if (was && was.k === k) return was;
    if (B.length < 60) return null; const A = root.msAnalyze(B, 6), Z = root.msZones(B, A.events, B.length), x = { k, B, E: A.events, Z }; READ.set(c.i, x); return x;
  }
  const layer = (c) => { if (c.idea) return c.idea; const d = el('div', 'cp-x cp-i', '<svg aria-hidden="true"></svg><div role="group" aria-label="Odds on this chart"></div><button type="button" class="gh" hidden></button>'); c.host.after(d); d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.className === 'gh') ghostCard(c, b); else card(c, b.dataset.o, b); }); c.idea = d; return d; };
  function paint(c) {
    if (!H) return; const on = c.i < H.S.n, odds = on && SET.odds && (!H.guest || cell(c).k === 'xau'), gh = on && SET.ghost && !H.guest && !H.view; if (!c.idea && !odds && !gh) return;
    const d = layer(c), ts = c.chart.timeScale(), W = Math.max(0, c.host.clientWidth - c.chart.priceScale('right').width()), PH = H.paneH(c), r = ts.getVisibleLogicalRange(), box = d.children[1], svg = d.children[0]; d.style.width = W + 'px'; svg.setAttribute('width', W); svg.setAttribute('height', Math.max(0, PH));
    const X = r && (odds || gh) ? read(c) : null, L = [];
    if (X && odds) { const put = (i, p, key, t, s) => { if (i < r.from || i > r.to) return; const x = ts.logicalToCoordinate(i), y = c.series.priceToCoordinate(p); if (x == null || y == null || x < 12 || x > W - 12 || y < 12 || y > PH - 12 || L.some((q) => Math.hypot(q.x - x, q.y - y) < 26)) return; L.push({ x, y, key, t, s }); };
      for (let j = X.E.length - 1; j >= 0 && L.length < 24; j--) { const e = X.E[j]; put(e.breakIdx, e.level, 'e' + j, e.structure ? 'C' : 'B', `${e.structure ? 'Change of character' : 'Break'} ${e.dir > 0 ? 'up' : 'down'}`); }
      for (let j = X.Z.length - 1, n = 0; j >= 0 && n < 8; j--) { const z = X.Z[j]; if (z.brokenIdx != null) continue; n++; put(Math.max(z.i, Math.ceil(r.from) + 1), (z.lo + z.hi) / 2, 'z' + j, 'Z', `${z.dir > 0 ? 'Buy' : 'Sell'} zone`); } }
    while (box.children.length > L.length) box.lastChild.remove(); while (box.children.length < L.length) { const b = el('button'); b.type = 'button'; box.append(b); }
    L.forEach((q, i) => { const b = box.children[i]; b.dataset.o = q.key; if (b.textContent !== q.t) b.textContent = q.t; b.setAttribute('aria-label', q.s + ': show its odds'); b.style.transform = `translate(${(q.x - 11).toFixed(1)}px,${(q.y - 11).toFixed(1)}px)`; });
    ghostPaint(c, gh ? X : null, svg, d.children[2], ts, W, PH);
  }
  function card(c, key, b) {
    const X = READ.get(c.i); if (!X) return; const zone = key[0] === 'z', x = (zone ? X.Z : X.E)[+key.slice(1)]; if (!x) return; X.odds = X.odds || { ...breakOdds(X.B, X.E), z: zoneOdds(X.B, X.Z) };
    const kind = zone ? 'z' : x.structure ? 'ch' : 'bo', r = X.odds[kind], [tone, head, why] = oddsWord(r), S = STUDY[kind], name = zone ? `${x.dir > 0 ? 'Buy' : 'Sell'} zone` : x.structure ? `Change of character ${x.dir > 0 ? 'up' : 'down'}` : `Break ${x.dir > 0 ? 'up' : 'down'}`, w = H.tfOf(c).l;
    const bar = r.n ? `<div class="od" role="img" aria-label="${pc(r.won)} reached the target, ${pc(r.need)} was needed"><i style="width:${(100 * r.won).toFixed(1)}%"></i><u style="left:${(100 * r.need).toFixed(1)}%"></u></div><p class="ok"><span>Reached the target: <b>${pc(r.won)}</b></span><span>Needed to break even: <b>${pc(r.need)}</b></span></p>` : '';
    const P = H.openPop(`<h3>${name}</h3><p class="ov ${tone}">${head}</p><p>${why}</p>${bar}
      <dl><dt>${zone ? 'Zones like it' : 'Moves like it'} on this ${esc(H.C.labelOf(cell(c).k))} ${esc(w)} chart</dt><dd>${big(r.n)}</dd>${r.n ? `<dt>Average result, before the spread</dt><dd class="${cls(r.mean)}">${sg(r.mean)}R${r.half == null ? '' : ` <small>give or take ${r.half.toFixed(2)}</small>`}</dd>` : ''}</dl>
      ${S ? `<p class="os">The desk's own test of the same rule, ${big(S.n)} trades on four markets: <b>${sg(S.before, 3)}R</b> before costs, <b class="dn">${sg(S.after, 3)}R</b> after.</p>` : ''}
      <p class="cx-f">${zone ? 'In at the zone\'s near edge on the first touch, stop behind the zone' : 'In at the next candle, stop 1.5 usual candles away'}, target twice the risk, closed after 48 candles. R is the amount risked. History, not advice.</p>${c.noOld || c.replay || X.B.length >= 5000 ? '' : '<button type="button" class="om" data-more>Use more history</button>'}`, b, 'exp-od');
    P.setAttribute('aria-label', 'Odds'); P.onclick = async (e) => { const q = e.target.closest('[data-more]'); if (!q) return; q.disabled = true; q.textContent = 'Reading older candles…'; const t0 = zone ? X.B[x.i].time : X.B[x.breakIdx].time, d0 = x.dir; await H.loadHistory(c, 5000); if (P.hidden || !P.classList.contains('exp-od')) return; const Y = read(c), L = zone ? Y.Z : Y.E, j = L.findIndex((y) => y.dir === d0 && Y.B[zone ? y.i : y.breakIdx].time === t0); if (j >= 0) card(c, (zone ? 'z' : 'e') + j, b); else { H.closePop(); H.note('More history is loaded. Tap a dot again.'); } };
  }

  // ---- the ghost: the member's own trades at a moment of this shape, drawn faintly from the last candle ----
  let MINE = null;
  function ghostPaint(c, X, svg, chip, ts, W, PH) {
    const none = () => { if (svg.innerHTML) svg.innerHTML = ''; chip.hidden = true; c.ghost = null; }; if (!X || !MINE) { none(); if (X && !MINE) H.trades(); return; }
    if (!X.gh) { const sec = H.tfOf(c).sec, end = c.replay ? X.B[X.B.length - 1].time + sec : Infinity, k = cell(c).k; X.gh = ghosts(X.B, MINE.filter((t) => t.mk === k && t.close <= end), (t) => H.place(X.B, t, sec)); }
    const G = X.gh; if (!G.hits.length) { none(); return; } c.ghost = G; const n = X.B.length, p0 = X.B[n - 1].close; let s = '';
    for (const g of G.hits.slice(0, 6)) { const pts = g.path.map((v, j) => [ts.logicalToCoordinate(n - 1 + j), c.series.priceToCoordinate(p0 + v * G.atr)]).filter((q) => q[0] != null && q[1] != null && q[0] < W); if (pts.length > 1) s += `<polyline class="${g.won ? 'w' : 'l'}" points="${pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')}"/>`; }
    if (svg.dataset.k !== s) { svg.dataset.k = s; svg.innerHTML = s; } const t = `You've been here ${G.hits.length === 1 ? 'once' : G.hits.length + ' times'}: ${G.won} won, ${G.lost} lost`; if (chip.textContent !== t) chip.textContent = t; chip.hidden = false; chip.style.top = Math.max(48, PH - 74) + 'px';
  }
  function ghostCard(c, b) {
    const G = c.ghost; if (!G) return; const d = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }), avg = mean(G.hits.map((g) => g.t.R).filter((v) => v != null));
    H.openPop(`<h3>Your ghost</h3><p>Before ${G.hits.length === 1 ? 'this trade' : 'these ' + G.hits.length + ' trades'} the chart had the shape it has now.</p><table><thead><tr><th>Trade</th><th>Alike</th><th>Result</th></tr></thead><tbody>${G.hits.slice(0, 12).map((g) => `<tr><th scope="row">${g.t.side > 0 ? 'Buy' : 'Sell'}, ${d(g.t.open)}</th><td>${pc(g.r)}</td><td class="${g.won ? 'up' : 'dn'}">${g.t.R != null ? sg(g.t.R) + 'R' : g.t.net != null ? sg(g.t.net) + ' ' + esc(g.t.ccy || '') : '–'}</td></tr>`).join('')}</tbody></table>${avg == null ? '' : `<p>Average: <b class="${cls(avg)}">${sg(avg)}R</b> a trade.</p>`}<p class="cx-f">${G.hits.length < 20 ? 'A handful of trades is a memory, not a forecast. ' : ''}The faint lines are what price did after each. Only you can see this.</p>`, b, 'cx-pop').setAttribute('aria-label', 'Your ghost');
  }

  // ---- the mood light ----
  let glow = null; const moodNow = () => { const c = H.act(); return c && c.bars && c.bars.length && !c.replay ? mood(H.shown(c), H.tfOf(c).sec, Date.now() / 1000) : null; };
  function light() {
    const m = SET.mood ? moodNow() : null, k = m && m.k !== 'usual' ? m.k : ''; if (!glow && !k) return; if (!glow) { glow = el('div', 'cp-mood', '<span role="status"></span>'); document.body.append(glow); }
    if (glow.dataset.k !== k) glow.dataset.k = k; const c = H.act(), t = k ? `${H.C.labelOf(cell(c).k)} is ${k === 'fast' ? 'fast' : 'quiet'}: ${m.r.toFixed(1)}× a usual candle` : ''; if (glow.firstChild.textContent !== t) glow.firstChild.textContent = t;
  }

  // ---- a big day ----
  let DAY = null;
  function days(anchor) {
    const w = (d) => new Date(d + 'T00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
    const P = H.openPop(`<h3>Big days</h3><p>The chart goes back to that morning and plays it at 5-minute candles. Pause, step, and guess what comes next.</p>${DAYS.map((d) => `<button type="button" data-d="${d.id}"><b>${d.t}</b><small>${H.C.labelOf(d.k)}, ${w(d.day)}. ${d.s}</small></button>`).join('')}`, anchor, 'menu exp'); P.setAttribute('aria-label', 'Big days');
    P.onclick = (e) => { const b = e.target.closest('[data-d]'); if (b) { H.closePop(); play(b.dataset.d); } };
  }
  async function play(id) {
    const d = DAYS.find((x) => x.id === id); if (!d) return; stopDay(); const t0 = stamp(d.day, '00:00'), t = stamp(d.day, d.from); H.note('Going back to ' + d.t + '…'); let B = [];
    try { B = await H.bars(d.k, '5m', `from=${t0 - 4 * 86400}&to=${t0 + 86400}`); } catch (e) {} const i = B.findIndex((b) => b.time >= t); if (i < 25) { H.note('That day\'s candles could not be read. Try again in a moment.'); return; }
    const c = H.past(d.k, '5m', B, B[i].time); if (!c) { H.note('The replay did not start.'); return; } const box = el('aside', 'cp-day', `<div class="h"><b>${d.t}</b><button type="button" class="x" aria-label="Leave this day">×</button></div><ol aria-live="polite"><li>The headlines appear here at the minute they came.</li></ol><p class="cx-f"></p>`); H.shell(c).append(box);
    DAY = { d, c, box, n: 0, R: c.replay }; box.querySelector('.x').onclick = () => H.leave(c); H.run(c); step();
  }
  function step() {
    const D = DAY; if (!D) return; if (D.c.replay !== D.R) { stopDay(); return; } const b = D.R.bars[D.R.at], now = b.time + 300, L = D.d.L.filter(([t]) => stamp(D.d.day, t) <= now); if (L.length !== D.n) { D.box.querySelector('ol').innerHTML = L.slice().reverse().map(([t, s], i) => `<li${i ? '' : ' class="new"'}><time>${t} UTC</time>${s}</li>`).join(''); D.n = L.length; }
    const end = D.R.at >= D.R.bars.length - 1, p0 = D.R.bars[D.R.start].close, ch = 100 * (b.close / p0 - 1), f = D.box.querySelector('.cx-f'), t = `${sg(ch)}% since you started${end ? '. The day is over: ' + D.d.s + '.' : ''}`; if (f.textContent !== t) f.textContent = t;
  }
  function stopDay() { if (DAY) { DAY.box.remove(); DAY = null; } }

  // ---- talk to the chart ----
  let REC = null;
  function talk(anchor) {
    const SR = root.SpeechRecognition || root.webkitSpeechRecognition; const P = H.openPop(`<h3>Talk to the chart</h3>${SR ? '<button type="button" class="mic" data-mic aria-pressed="false">Tap and speak</button>' : '<p>This browser cannot listen. Type it instead.</p>'}<form><input type="text" aria-label="What should the chart do?" placeholder="Gold, 15 minutes, mark the structure" autocomplete="off" maxlength="160"><button type="submit">Do it</button></form><p class="say" role="status"></p>
      <h4>Try</h4>${['Gold, 15 minutes, mark the structure', 'Euro dollar, one hour, add RSI', 'Mark yesterday\'s high and low', 'Zoom out', 'Replay yesterday'].map((x) => `<button type="button" data-try="${x}">${x}</button>`).join('')}${SR ? '<p class="cx-f">Your browser turns speech into words. Some browsers, such as Chrome, send the sound to their own maker for that. This site never receives or keeps it.</p>' : ''}`, anchor, 'menu exp talk'); P.setAttribute('aria-label', 'Talk to the chart');
    const say = P.querySelector('.say'), inp = P.querySelector('input'), mic = P.querySelector('[data-mic]'), go = async (q) => { if (!q.trim()) return; say.textContent = 'Working on it…'; const t = await obey(q); if (P.classList.contains('talk')) say.textContent = t; else H.note(t); };
    P.querySelector('form').onsubmit = (e) => { e.preventDefault(); go(inp.value); };
    P.onclick = (e) => { const b = e.target.closest('[data-try]'); if (b) { inp.value = b.dataset.try; go(inp.value); return; } if (!e.target.closest('[data-mic]')) return; if (REC) { REC.stop(); return; } const r = REC = new SR(); r.lang = navigator.language && /^en/i.test(navigator.language) ? navigator.language : 'en-GB'; r.interimResults = true; let last = '';
      const done = () => { REC = null; mic.setAttribute('aria-pressed', 'false'); mic.textContent = 'Tap and speak'; }; mic.setAttribute('aria-pressed', 'true'); mic.textContent = 'Listening… tap to stop'; say.textContent = '';
      r.onresult = (ev) => { last = [...ev.results].map((x) => x[0].transcript).join(' '); inp.value = last.trim(); }; r.onerror = (ev) => { say.textContent = ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'The microphone is blocked for this site. Allow it in the browser, or type instead.' : ev.error === 'no-speech' ? 'I heard nothing. Try again.' : 'Listening did not work. Type it instead.'; }; r.onend = () => { done(); if (last.trim()) go(last); }; try { r.start(); } catch (x) { done(); say.textContent = 'Listening did not start. Type it instead.'; } };
  }
  async function obey(q) {
    const T = await H.need('pet-desk', 'AureumPetDesk').then(() => H.need('pet-tasks', 'AureumPetTasks')), OK = ['ind', 'unind', 'level', 'mark', 'unmark', 'replay', 'charts', 'chart'], more = (x) => { let L = null; try { L = T && T.plan(x); } catch (e) {} return L && L.every((s) => OK.includes(s.do)) ? L.map((s) => (s.do === 'chart' ? { do: 'charts', list: [{ ...(s.market ? { k: s.market } : {}), ...(s.frame ? { tf: s.frame } : {}) }] } : s)) : null; };
    // one sentence can hold several wishes: each part between commas is read by itself first, then the whole
    const has = (k) => !!H.C.BY[k], parts = q.split(/,| then | and then |;/).filter((x) => x.trim()), each = parts.map((x) => command(x, has, more)); let L = each.every((x) => x.length) ? each.flat() : command(q, has, more); if (!L.length) return 'I did not get that. Try a market, a timeframe, an indicator or “mark the structure”.';
    const ch = L.filter((s) => s.do === 'charts' && s.list.length === 1); if (ch.length > 1) { const one = { do: 'charts', list: [Object.assign({}, ...ch.map((s) => s.list[0]))] }; L = [one, ...L.filter((s) => !ch.includes(s))]; }
    const said = []; for (const s of L) try { if (s.market && !['charts'].includes(s.do)) await H.pet.do({ do: 'charts', list: [{ k: s.market }] }); said.push(await (H.pet.can(s.do) ? H.pet.do(s) : own(s))); } catch (e) { said.push(e && e.plain ? e.message : 'That did not work.'); break; } return said.filter(Boolean).join(' ');
  }
  async function own(s) {
    if (s.do === 'markup') return H.markup(s.on); if (s.do === 'odds') { toggle('odds', true); return 'Tap a dot on the chart to see its odds.'; } if (s.do === 'theme') { H.theme(s.v); return `The ${s.v} look is on.`; } if (s.do === 'zoom') { H.zoom(s.v); return s.v > 0 ? 'Closer.' : 'Further out.'; } if (s.do === 'fit') { H.fit(); return 'At the latest candle.'; } if (s.do === 'day') { H.closePop(); play(s.id); return ''; } return '';
  }

  // ---- the gold chart for a website ----
  function embed(anchor) {
    const code = `<iframe src="${location.origin}/embed/gold" title="Live gold chart by Aureum Desk" width="100%" height="420" style="border:0;border-radius:12px" loading="lazy"></iframe>`;
    const P = H.openPop(`<h3>Gold chart for a website</h3><p>Paste this into any page. It shows the live gold chart with a link back to Charts Pro.</p><textarea readonly rows="5" aria-label="The code">${esc(code)}</textarea><button type="button" data-cp>Copy the code</button><button type="button" data-see>See it first</button><p class="cx-f">Whoever has the code can show your chart.</p>`, anchor, 'menu exp'); P.setAttribute('aria-label', 'Gold chart for a website');
    P.onclick = (e) => { if (e.target.closest('[data-see]')) root.open('/embed/gold', '_blank', 'noopener'); if (e.target.closest('[data-cp]')) navigator.clipboard.writeText(code).then(() => H.note('The code is copied.'), () => { P.querySelector('textarea').select(); H.note('Press copy on your keyboard.'); }); };
  }

  root.CPI = { open, panel, paint, mine: (T) => { MINE = T; for (const x of READ.values()) delete x.gh; }, set: (k, on) => toggle(k, on), on: (k) => !!SET[k], play, obey, _pure: pure,
    mount(h) { if (H) return; H = h; setInterval(() => { if (DAY) step(); }, 200); setInterval(light, 2000); light(); if (SET.traps) lens((M) => M.traps(true)); H.repaint(); } };
})(typeof window !== 'undefined' ? window : globalThis);
