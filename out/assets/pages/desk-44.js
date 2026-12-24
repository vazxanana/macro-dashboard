/* Chart waiting state and market hours (29 Nov 2026). Display only: reads each chart's candles and the clock, writes text.
   (1) A chart with no candles yet says so ("Loading XAU/USD H1"), and after LATE ms that the feed has not answered, with a Reload
   button (the page's own reload; the chart also retries by itself). (2) The status bar names the market's session: open, the
   daily break, or closed with the reopen time. Hours are the usual retail CFD week on the New York clock (forex: Sun 17:00 to
   Fri 17:00; metals and indices: Sun 18:00 to Fri 17:00 with a 17:00-18:00 break each day); exchange holidays are not known
   here, so a holiday reads as open. Crypto: always open. `window.MS_CW` pure pieces, `window.msChartWait()` read-only view. */
(function () {
  'use strict';
  if (document.documentElement.dataset.role === 'public') return;
  const LATE = 12000;
  // New York wall clock of a UTC time (Intl; falls back to UTC-5)
  // one formatter for the page (site pass, 5 Dec 2026: a new one per call made the search below cost 40-110 ms a second)
  let NYF = null;
  function nyParts(ms) {
    try { const f = NYF || (NYF = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }));
      const o = {}; for (const x of f.formatToParts(new Date(ms))) o[x.type] = x.value;
      return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), min: (+o.hour % 24) * 60 + +o.minute }; }
    catch (e) { const d = new Date(ms - 5 * 3600e3); return { dow: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; }
  }
  // pure: { state: 'open' | 'break' | 'shut' | 'always' } for a market group at a UTC time
  function session(group, ms) {
    if (group === 'Crypto') return { state: 'always' };
    const { dow, min } = nyParts(ms), fx = group === 'Forex', open = fx ? 17 * 60 : 18 * 60;
    if (dow === 6 || (dow === 5 && min >= 17 * 60) || (dow === 0 && min < open)) return { state: 'shut' };
    if (!fx && min >= 17 * 60 && min < 18 * 60) return { state: 'break' };
    return { state: 'open' };
  }
  // pure: minutes from `ms` until the session state changes (looked up minute by minute, at most 3 days)
  function untilChange(group, ms) {
    const s = session(group, ms).state; if (s === 'always') return null;
    // 15-minute steps, then the minute inside the step where it changed (the same answer, about 15 times fewer lookups)
    for (let k = 15; k <= 3 * 1440 + 14; k += 15) if (session(group, ms + Math.min(k, 3 * 1440) * 60e3).state !== s) {
      for (let j = k - 14; j <= k; j++) if (j <= 3 * 1440 && session(group, ms + j * 60e3).state !== s) return j;
    }
    return null;
  }
  const span = (m) => m == null ? '' : m < 60 ? m + ' min' : m < 48 * 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : Math.round(m / 60) + ' h';
  function sessionText(group, ms) {
    const s = session(group, ms).state, m = untilChange(group, ms);
    if (s === 'always') return { cls: '', text: 'Market open, 24/7' };
    if (s === 'open') return { cls: '', text: 'Market open · closes in ' + span(m) };
    if (s === 'break') return { cls: 'brk', text: 'Daily break · reopens in ' + span(m) };
    const at = new Date(ms + m * 60e3), d = at.toUTCString().slice(0, 3) + ' ' + at.toISOString().slice(11, 16) + ' UTC';
    return { cls: 'shut', text: 'Market closed · opens ' + d + ' (in ' + span(m) + ')' };
  }
  window.MS_CW = { session, untilChange, sessionText, nyParts };
  const cur = () => { try { return (window.msMarkets ? window.msMarkets() : []).find((x) => x.on) || null; } catch (e) { return null; } };
  // (1) the waiting card on each chart
  const W = new Map();
  function chartName(cx) { const p = cx.el.closest('.ms-pane, .mm-c, .sp-right'), b = p && p.querySelector('.ph-tf, .ms-ph b');
    const tf = b ? b.textContent.replace(/[▾⌄]/g, '').trim() : '', m = p && p.querySelector('.ph-mk'), mk = (m && m.textContent.trim()) || ((cur() || {}).label || '');
    return (mk + ' ' + tf).trim(); }
  function look(cx) {
    if (!cx || !cx.el || !cx.el.parentElement) return;
    let o = W.get(cx);
    const n = (() => { try { const b = cx.bars ? cx.bars() : null; return b ? b.length : 0; } catch (e) { return 0; } })();
    if (!o) { if (n) return; const host = cx.el.parentElement; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      const box = document.createElement('div'); box.className = 'ch-wait'; box.setAttribute('role', 'status');
      box.innerHTML = '<div class="cw-b"><span class="cw-t"><i class="cw-dot" aria-hidden="true"></i><span class="cw-n"></span></span><span class="cw-s"></span></div>';
      host.appendChild(box); o = { box, at: Date.now() }; W.set(cx, o); }
    if (n) { o.box.hidden = true; o.at = Date.now(); return; }
    if (!(cx.el.offsetWidth > 0)) return;
    const late = Date.now() - o.at > LATE, nm = chartName(cx), I = cur(), shut = I && session(I.group, Date.now()).state === 'shut';
    o.box.hidden = false; o.box.classList.toggle('cw-late', late);
    const t = late ? 'No candles for ' + (nm || 'this chart') + ' yet' : 'Loading ' + (nm || 'candles');
    const sub = late ? 'The price feed has not answered. The chart keeps trying by itself.' + (shut ? ' The market is closed, so prices will not move until it opens.' : '') : '';
    if (o.box.querySelector('.cw-n').textContent !== t) o.box.querySelector('.cw-n').textContent = t;
    const s = o.box.querySelector('.cw-s'); if (s.textContent !== sub) s.textContent = sub;
    let btn = o.box.querySelector('button');
    if (late && !btn) { btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Reload the page'; btn.addEventListener('click', () => location.reload()); o.box.querySelector('.cw-b').appendChild(btn); }
    if (!late && btn) btn.remove();
  }
  // (2) the market's session in the status bar
  let mk = null;
  function bar() {
    const b = document.getElementById('ms-stb'); if (!b || !b.offsetParent) return;   // a hidden status bar is not drawn
    if (!mk) { const sp = b.querySelector('.sb-sp'); if (!sp) return; mk = document.createElement('span'); mk.className = 'sb-mk'; mk.innerHTML = '<i aria-hidden="true"></i><span></span>'; sp.after(mk); }
    const I = cur(); if (!I) { mk.hidden = true; return; } mk.hidden = false;
    const r = sessionText(I.group, Date.now()); mk.className = 'sb-mk' + (r.cls ? ' ' + r.cls : ''); const tx = r.text;
    if (mk.lastChild.textContent !== tx) { mk.lastChild.textContent = tx; mk.title = I.label + ': ' + tx + '. Usual hours on the New York clock; holidays are not shown.'; }
  }
  function tick() { if (document.hidden) return; if (window.msCharts) window.msCharts.list.forEach(look); bar(); }
  document.addEventListener('ms:chart', (e) => look(e.detail));
  setTimeout(tick, 300); setInterval(tick, 1000);
  window.msChartWait = () => ({ waiting: [...W.values()].filter((o) => !o.box.hidden).length, market: mk ? mk.lastChild.textContent : null });
})();
