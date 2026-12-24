/* Chart of the Day (23 Dec 2026, owner: "Do all"; /challenge, open to everyone): once a day everybody gets the same past chart with its market, dates and
   prices hidden, chooses buy, sell or pass, and sees what happened. The day number alone picks the market and the hour, so no server and no account is
   needed; the results stay on this device. One chart is mostly luck and the page says so. Tests: tests/challenge.test.mjs. Uses public candles (/md/bars). */
(function (root) {
  'use strict';
  const DAY0 = Date.UTC(2026, 11, 23) / 864e5, MK = [['xau', 'Gold', 2], ['nas100', 'Nasdaq 100', 0], ['eurusd', 'Euro / US dollar', 5], ['gbpusd', 'Pound / US dollar', 5], ['usdjpy', 'US dollar / Yen', 3], ['spx500', 'S&P 500', 1], ['xag', 'Silver', 3], ['wtico', 'US crude oil', 2]];
  const SEE = 110, PLAY = 24, STOP = 1.5, GOAL = 1.5, HR = 3600;   // hourly candles; the stop is 1.5 usual candles away, the target 1.5 times that risk
  const no = (ms) => Math.floor(ms / 864e5) - DAY0 + 1;
  function rnd(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // the market and the moment of day n. Tuesday to Thursday, 07:00 to 16:00 UTC, so a day of candles follows; try 1, 2, … when a date has no candles
  function pick(n, tr = 0) { const r = rnd(n * 31 + tr * 7919 + 17), m = MK[Math.floor(r() * MK.length)], w0 = Date.UTC(2020, 2, 2) / 1000, weeks = 334, t = w0 + Math.floor(r() * weeks) * 7 * 86400 + (1 + Math.floor(r() * 3)) * 86400 + (7 + Math.floor(r() * 10)) * HR; return { k: m[0], name: m[1], dec: m[2], t }; }
  function cut(B, t) { const i = B.findIndex((b) => b.time >= t); if (i < SEE || i + PLAY > B.length || B[i].time - t > 4 * HR || B[i + PLAY - 1].time - B[i].time > 4 * 86400) return null; return { before: B.slice(i - SEE, i), after: B.slice(i, i + PLAY) }; }
  function plan(before) { let s = 0; const n = before.length; for (let i = n - 14; i < n; i++) s += Math.max(before[i].high, before[i - 1].close) - Math.min(before[i].low, before[i - 1].close); return { p: before[n - 1].close, risk: STOP * s / 14 }; }
  // side 1 buy, -1 sell: the result in R; the stop is read first when one candle holds both, and a candle that opens beyond it is out at that open
  function settle(before, after, side) { const { risk } = plan(before), p = after[0].open, stop = p - side * risk, goal = p + side * GOAL * risk; for (let i = 0; i < after.length; i++) { const b = after[i]; if (i && (b.open - stop) * side < 0) return { r: Math.round((b.open - p) * side / risk * 100) / 100, i, why: 'stop' }; if (side > 0 ? b.low <= stop : b.high >= stop) return { r: -1, i, why: 'stop' }; if (side > 0 ? b.high >= goal : b.low <= goal) return { r: GOAL, i, why: 'goal' }; } return { r: Math.round((after[after.length - 1].close - p) * side / risk * 100) / 100, i: after.length - 1, why: 'time' }; }
  // the record on this device: { d: { [day]: [side, r] } }
  function stats(d, today) { const K = Object.keys(d).map(Number).filter((k) => k > 0 && k <= today).sort((a, b) => a - b), T = K.map((k) => d[k]).filter((x) => x[0]), sum = T.reduce((s, x) => s + x[1], 0); let streak = 0, k = d[today] ? today : today - 1; while (d[k]) { streak++; k--; } return { played: K.length, trades: T.length, won: T.filter((x) => x[1] > 0).length, sum, avg: T.length ? sum / T.length : null, streak }; }
  const sg = (v, d = 2) => { const x = Math.abs(v).toFixed(d); return (+x ? (v > 0 ? '+' : '−') : '') + x; };
  function share(n, res, st) { const c = !res[0] ? '⬜' : res[1] > 0 ? '🟩' : '🟥'; return `Aureum Chart of the Day ${n}\n${c} ${res[0] ? (res[0] > 0 ? 'Buy' : 'Sell') + ' ' + sg(res[1]) + 'R' : 'Passed'}${st.streak > 1 ? `, ${st.streak} days in a row` : ''}\naureumdesk.co.uk/challenge`; }
  const pure = { no, pick, cut, plan, settle, stats, share, MK, SEE, PLAY, GOAL }; if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  // ==================== the page ====================
  const $ = (q) => document.querySelector(q), KEY = 'au-cotd', today = no(Date.now()); let REC = {}; try { REC = JSON.parse(localStorage.getItem(KEY) || '{}').d || {}; } catch (e) {} const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ d: REC })); } catch (e) {} };
  let X = null, chart = null, ser = null, lines = [];
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), LW = root.LightweightCharts;
  // the library reads plain colours only: the page's own are painted and read back
  const hex = (v, no) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = no; c.fillStyle = v || no; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return `rgba(${d[0]},${d[1]},${d[2]},${(d[3] / 255).toFixed(2)})`; };
  function look() { const up = hex(css('--au-gain'), '#1a9f7a'), dn = hex(css('--au-loss'), '#d5434f'), ink = hex(css('--au-ink-3'), '#6b7280'), ln = hex(css('--au-line'), '#d9dde3'); chart.applyOptions({ layout: { background: { color: 'transparent' }, textColor: ink, fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12, attributionLogo: false }, grid: { vertLines: { visible: false }, horzLines: { color: ln } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false } }); ser.applyOptions({ upColor: up, downColor: dn, borderUpColor: up, borderDownColor: dn, wickUpColor: up, wickDownColor: dn }); X.up = up; X.dn = dn; X.ink = ink; }
  const pct = (v) => 100 * (v / X.p0 - 1), bar = (b, i) => ({ time: (i + 1) * 86400, open: pct(b.open), high: pct(b.high), low: pct(b.low), close: pct(b.close) });
  function draw() {
    const el = $('#cd-chart'); el.textContent = ''; chart = LW.createChart(el, { autoSize: true, handleScroll: false, handleScale: false, crosshair: { mode: 0, vertLine: { labelVisible: false }, horzLine: {} }, timeScale: { visible: false }, localization: { priceFormatter: (v) => sg(v) + '%' } }); ser = chart.addSeries(LW.CandlestickSeries, { priceLineVisible: false, lastValueVisible: false }); look(); ser.setData(X.before.map(bar)); chart.timeScale().setVisibleLogicalRange({ from: -1, to: SEE + PLAY + 1 });
    new MutationObserver(look).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  function levels(side) { const p = X.after[0].open, r = X.risk, L = [[p, X.ink, side > 0 ? 'Bought here' : 'Sold here', 0], [p - side * r, X.dn, 'Stop', 2], [p + side * GOAL * r, X.up, 'Target', 2]]; lines = L.map(([v, c, t, s]) => ser.createPriceLine({ price: pct(v), color: c, title: t, lineWidth: 1, lineStyle: s, axisLabelVisible: true })); }
  async function choose(side) {
    if (REC[today] || X.busy) return; X.busy = true; $('#cd-ask').hidden = true; if (side) levels(side); const res = side ? settle(X.before, X.after, side) : { r: 0 }; REC[today] = [side, res.r]; keep(); $('#cd-say').textContent = side ? 'Watch what happened next…' : 'You passed. This is what happened next…';
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches; for (let i = 0; i < X.after.length; i++) { ser.update(bar(X.after[i], SEE + i)); if (!quick) await new Promise((ok) => setTimeout(ok, 260)); } done();
  }
  function done() {
    const [side, r] = REC[today], s = stats(REC, today), d = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), res = side ? settle(X.before, X.after, side) : null, other = [1, -1].map((q) => settle(X.before, X.after, q).r), end = $('#cd-end');
    $('#cd-say').textContent = ''; $('#cd-k').textContent = X.name; $('#cd-t').textContent = `${d(X.t)}, hourly candles`; const word = !side ? 'You passed' : res.why === 'goal' ? 'Target reached' : res.why === 'stop' ? 'Stopped out' : r > 0 ? 'Time was up, in profit' : r < 0 ? 'Time was up, at a loss' : 'Time was up, level';
    end.innerHTML = `<h2 class="${r > 0 ? 'up' : r < 0 ? 'dn' : ''}">${word}${side ? `: ${sg(r)}R` : ''}</h2><p>${side ? `A ${side > 0 ? 'sell' : 'buy'} would have made ${sg(other[side > 0 ? 1 : 0])}R.` : `A buy would have made ${sg(other[0])}R, a sell ${sg(other[1])}R.`} R is the amount you risk on one trade.</p>
      <dl><div><dt>Days in a row</dt><dd>${s.streak}</dd></div><div><dt>Won</dt><dd>${s.trades ? `${s.won} of ${s.trades}` : '–'}</dd></div><div><dt>All results</dt><dd class="${s.sum > 0 ? 'up' : s.sum < 0 ? 'dn' : ''}">${s.trades ? sg(s.sum) + 'R' : '–'}</dd></div></dl>
      <div class="cd-act"><button type="button" class="go" id="cd-share">Share my result</button><a href="/pro?s=xau">Open the live gold chart</a></div><p class="cd-note">${s.trades < 30 ? `One chart is mostly luck. Come back until you have 30 trades (${s.trades} so far) and the total starts to mean something.` : 'With these stops, guessing comes out near zero over time. Your total says how far you are from guessing.'}</p><p class="cd-next" id="cd-next"></p>`; end.hidden = false; $('#cd-ask').hidden = true;
    $('#cd-share').onclick = async () => { const t = share(today, REC[today], s); try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: t }); return; } await navigator.clipboard.writeText(t); $('#cd-share').textContent = 'Copied, paste it anywhere'; } catch (e) { if (!e || e.name !== 'AbortError') $('#cd-share').textContent = 'It could not be copied here'; } };
    const tick = () => { const ms = (DAY0 + today) * 864e5 - Date.now(), h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4), n = $('#cd-next'); if (n) n.textContent = ms > 0 ? `Next chart in ${h ? h + ' h ' : ''}${m} min` : 'The next chart is ready: reload the page.'; }; tick(); setInterval(tick, 20000);
  }
  function again(t) { const say = $('#cd-say'), b = document.createElement('button'); b.type = 'button'; b.className = 'cd-again'; b.textContent = 'Try again'; b.onclick = () => { say.textContent = 'Reading the chart…'; start(); }; say.textContent = t + ' '; say.append(b); }
  async function start() {
    $('#cd-no').textContent = today; for (let tr = 0; tr < 6 && !X; tr++) { const q = pick(today, tr); let j = null; try { const r = await fetch(`/md/bars?sym=${q.k}&tf=1h&from=${q.t - 10 * 86400}&to=${q.t + 5 * 86400}`); if (!r.ok) throw 0; j = await r.json(); } catch (e) { again('The chart could not be read.'); return; } const c = cut((j && j.bars) || [], q.t); if (c) X = { ...q, ...c, ...plan(c.before), p0: c.before[c.before.length - 1].close }; }
    if (!X) { $('#cd-say').textContent = 'Today\'s chart is not ready. Try again later.'; return; } draw();
    if (REC[today]) { X.after.forEach((b, i) => ser.update(bar(b, SEE + i))); if (REC[today][0]) levels(REC[today][0]); done(); return; } $('#cd-say').textContent = ''; $('#cd-ask').hidden = false;
    $('#cd-ask').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) choose(+b.dataset.s); };
  }
  start();
})(typeof window !== 'undefined' ? window : globalThis);
