/* Charts fit the window, and the desktop watchlist (26 Nov 2026). Display only: it measures, sets two CSS lengths and draws a
   list of links; it sends no order and keeps two display preferences on this device (ms-wlp, ms-tv-v1). */
(function () {
  'use strict';
  const H = document.documentElement, V = document.getElementById('v-charts'); if (!V) return;
  const pub = () => H.dataset.role === 'public';
  const vis = (e) => !!e && e.offsetHeight > 0 && getComputedStyle(e).visibility !== 'hidden';
  const pget = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const pset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  // pure: the chart height that makes `rows` rows of charts end at the bottom of the window
  function heightFor(o) {
    const av = o.win - o.top - o.reserve - o.pad, rows = Math.max(1, o.rows | 0), gap = o.gap || 0;
    const h = Math.floor((av - gap * (rows - 1)) / rows - o.chrome);
    return { av: Math.max(0, Math.floor(av)), h: Math.max(rows > 1 ? o.minHalf : o.minOne, h) };
  }
  function rowsOf(view, n, narrow) {
    if (view === 'all') return 2;
    if (view === 'lay') return n >= 3 ? 2 : (narrow && n === 2 ? 2 : 1);
    if (view === 'split') return narrow ? 2 : 1;
    return 1;
  }
  let raf = 0, last = '';
  function fit() {
    raf = 0;
    const grid = V.querySelector('.ms-grid4'), on = H.dataset.view === 'charts' && !pub() && grid && V.offsetHeight > 0 && !V.classList.contains('ch-fake-fs') && !document.fullscreenElement;
    if (!on) { if (!grid || H.dataset.view !== 'charts' || pub()) H.removeAttribute('data-chfit'); return; }
    const win = innerHeight, y = scrollY;
    let reserve = 0;
    for (const e of [document.querySelector('nav.btab'), document.getElementById('ms-wb'), document.getElementById('ms-stb')]) if (vis(e) && getComputedStyle(e).position === 'fixed') { const t = e.getBoundingClientRect().top; if (t > win * 0.6) reserve = Math.max(reserve, win - t); }   // a bar at the bottom of the screen (the desktop's side rail is the same nav, fixed at the left: not counted)
    const pad = reserve ? 6 : 10, narrow = innerWidth <= 900, short = win <= 560;
    const set = {};
    if (vis(grid)) {
      // the pane with the least around its chart: a pane that spans two rows (Layout with three charts) is taller than its chart
      const ps = [...grid.querySelectorAll('.ms-pane')].filter(vis).map((p) => [p, p.querySelector('.ms-chart')]).filter((x) => x[1]).sort((a, b) => (a[0].offsetHeight - a[1].offsetHeight) - (b[0].offsetHeight - b[1].offsetHeight));
      const pane = ps.length ? ps[0][0] : null, ch = pane && ps[0][1];
      if (pane && ch) {
        const gap = parseFloat(getComputedStyle(grid).rowGap) || 0, chrome = Math.max(0, pane.offsetHeight - ch.offsetHeight);
        const r = heightFor({ win, top: grid.getBoundingClientRect().top + y, reserve, pad, gap, chrome, rows: rowsOf(grid.dataset.view, +grid.dataset.layN || 1, narrow), minOne: short ? 170 : 260, minHalf: short ? 150 : 200 });
        set['--ch-h'] = r.h + 'px'; set['--ch-av'] = Math.max(300, r.av) + 'px'; set['--ch-h2'] = (r.h * 2 + gap + chrome) + 'px';
      }
    }
    const mm = document.getElementById('ms-mm'), mg = mm && mm.querySelector('.mm-g'), cell = mg && [...mg.children].find(vis), mc = cell && cell.querySelector('.mm-chart');
    if (mc) {
      const n = +mm.dataset.n || [...mg.children].filter(vis).length, r = heightFor({ win, top: mg.getBoundingClientRect().top + y, reserve, pad, gap: parseFloat(getComputedStyle(mg).rowGap) || 0, chrome: cell.offsetHeight - mc.offsetHeight, rows: narrow ? Math.min(2, n) : n >= 4 ? 2 : 1, minOne: 260, minHalf: 200 });
      set['--mm-h'] = r.h + 'px'; if (!set['--ch-av']) set['--ch-av'] = Math.max(300, r.av) + 'px';
    }
    const k = JSON.stringify(set); if (k !== last) { last = k; for (const p in set) H.style.setProperty(p, set[p]); }
    if (Object.keys(set).length) H.setAttribute('data-chfit', '1');
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(fit); };
  addEventListener('resize', ask); addEventListener('orientationchange', ask); addEventListener('hashchange', () => setTimeout(ask, 60)); addEventListener('ms:phone', ask);
  document.addEventListener('fullscreenchange', ask);
  if (window.visualViewport) visualViewport.addEventListener('resize', ask);
  try {
    const ro = new ResizeObserver(ask);
    for (const s of ['header.top', '#v-charts .sec-h', '#ms-phase', '#ms-pp', '#ms-sp-bar', '#ms-ict-strip', '#ms-wb', '#ms-mm .mm-bar']) { const e = document.querySelector(s); if (e) ro.observe(e); }
    const mo = new MutationObserver(ask);
    mo.observe(H, { attributes: true, attributeFilter: ['data-view', 'data-phone', 'data-clean', 'data-role', 'data-chnav'] });
    mo.observe(V, { attributes: true, attributeFilter: ['class', 'data-ps-more'], subtree: false });
    const hook = () => { const g = V.querySelector('.ms-grid4'); if (!g) return false; mo.observe(g, { attributes: true, attributeFilter: ['data-view', 'data-lay-n'] }); const mm = document.getElementById('ms-mm'); if (mm) mo.observe(mm, { attributes: true, attributeFilter: ['hidden', 'data-n', 'class'] }); return true; };
    hook();
  } catch (e) {}
  setInterval(ask, 2500);   // late parts (the readout under a chart, a strip that arrives with data) are measured too
  ask();

  // the Menu button a short window gets in place of the site header
  const bar = V.querySelector('.sec-h');
  if (bar && !document.getElementById('ms-fit-menu')) {
    const a = document.createElement('button'); a.type = 'button'; a.id = 'ms-fit-menu'; a.setAttribute('aria-label', 'Show or hide the site menu'); a.title = 'Menu'; a.setAttribute('aria-pressed', 'false');
    a.addEventListener('click', () => { const on = H.dataset.chnav !== '1'; if (on) H.dataset.chnav = '1'; else delete H.dataset.chnav; a.setAttribute('aria-pressed', String(on)); ask(); setTimeout(ask, 120); });
    a.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    bar.insertBefore(a, bar.firstChild);
  }

  // the Market phase strip is a chip in the toolbar from 1024 px (a comment marks its own place, where it goes back)
  (function phase() {
    if (!bar || !window.matchMedia) return;
    const mq = matchMedia('(min-width: 1024px)'); let ph = null, home = null, n = 0;   // 1024 px since 29 Nov 2026 (it took a row of its own below 1180)
    const go = () => { if (!ph) return; if (mq.matches && !pub()) { if (ph.parentNode !== bar) bar.appendChild(ph); } else if (ph.parentNode === bar && home.parentNode) home.parentNode.insertBefore(ph, home.nextSibling); ask(); };
    (mq.addEventListener ? mq.addEventListener('change', go) : mq.addListener(go));
    const t = setInterval(() => {   // the strip is made by its own script a moment after the page
      const e = document.getElementById('ms-phase'); if (!e) { if (++n > 120) clearInterval(t); return; }
      clearInterval(t); ph = e; home = document.createComment('ms-phase'); ph.parentNode.insertBefore(home, ph); go();
    }, 250);
  })();

  // one chart first, once a device: a chart app opens on one chart (All, Split, Layout and Markets stay one tap away)
  (function once() {
    if (pub() || pget('ms-tv-v1')) return;
    let tries = 0; const t = setInterval(() => {
      const g = V.querySelector('.ms-grid4[data-view]'); if (!g && ++tries < 80) return; clearInterval(t); if (!g) return;
      pset('ms-tv-v1', '1');
      if (g.dataset.view === 'all' && innerWidth >= 1000) { const b = V.querySelector('[data-view="1h"]'); if (b) b.click(); }
    }, 250);
  })();

  // ---- watchlist
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function rowsHtml(list, Q, q) {
    const f = String(q || '').trim().toLowerCase(), out = []; let g = null;
    for (const m of list) {
      if (f && !(m.label + ' ' + m.name + ' ' + m.k).toLowerCase().includes(f)) continue;
      if (m.group && m.group !== g) { g = m.group; out.push('<div class="wlp-g">' + esc(g) + '</div>'); }
      const r = Q && Q[m.k], d = m.dec == null ? 2 : m.dec, up = r && r.ch >= 0;
      out.push('<a class="wlp-i' + (m.on ? ' cur' : '') + '" href="?s=' + encodeURIComponent(m.k) + '#charts"' + (m.on ? ' aria-current="true"' : '') + '><span>' + esc(m.label) + '</span><span class="wlp-p">' + (r ? esc((+r.c).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })) : '—') + '</span><span class="wlp-c ' + (r ? (up ? 'up' : 'dn') : '') + '">' + (r ? (up ? '+' : '−') + Math.abs(r.ch).toFixed(2) + '%' : '') + '</span></a>');
    }
    return out.join('') || '<div class="wlp-g">No market matches.</div>';
  }
  window.MS_FIT = { heightFor, rowsOf, rowsHtml };
  const row = V.querySelector('.ch-row');
  if (row && bar && typeof window.msMarkets === 'function') {
    const p = document.createElement('aside'); p.id = 'ms-wlp'; p.setAttribute('aria-label', 'Watchlist');
    p.innerHTML = '<div class="wlp-h"><b>Watchlist</b><input class="wlp-q" type="search" placeholder="Find a market" aria-label="Find a market in the watchlist"><button type="button" class="wlp-x" aria-label="Hide the watchlist" title="Hide the watchlist">&times;</button></div><div class="wlp-cols" aria-hidden="true"><span>Symbol</span><span>Last</span><span title="Change against the previous day&#39;s close (crypto: today&#39;s 00:00 UTC open)">Chg%</span></div><div class="wlp-l"></div><div class="wlp-n">Change against the previous day\'s close (crypto: today\'s 00:00 UTC open).</div>';
    row.appendChild(p);
    const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'ms-wlp-btn'; btn.textContent = 'Watchlist'; btn.title = 'Show the watchlist beside the chart';
    row.appendChild(btn);
    const L = p.querySelector('.wlp-l'), q = p.querySelector('.wlp-q'); let Q = {};
    const draw = () => { const h = rowsHtml(window.msMarkets(), Q, q.value); if (L._h !== h) { L._h = h; L.innerHTML = h; } };
    const load = async () => { if (!vis(p) || document.hidden || typeof window.msQuotes !== 'function') return; try { Q = Object.assign({}, window.msCryptoQuotes ? await window.msCryptoQuotes() : {}, await window.msQuotes() || Q); } catch (e) {} draw(); };
    const state = (on) => { H.dataset.wlp = on ? '1' : '0'; btn.setAttribute('aria-pressed', String(on)); pset('ms-wlp', on ? '1' : '0'); ask(); if (on) { draw(); setTimeout(load, 50); } };
    btn.addEventListener('click', () => state(true)); p.querySelector('.wlp-x').addEventListener('click', () => { state(false); btn.focus(); });
    q.addEventListener('input', draw);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = L.querySelector('a.wlp-i'); if (a) location.href = a.href; } e.stopPropagation(); });
    H.dataset.wlp = pget('ms-wlp') === '0' ? '0' : '1'; btn.setAttribute('aria-pressed', String(H.dataset.wlp === '1'));
    draw(); setTimeout(load, 4000); setInterval(load, 30e3);
    window.msWatchlist = () => ({ on: H.dataset.wlp === '1', shown: vis(p), rows: L.querySelectorAll('a.wlp-i').length, priced: L.querySelectorAll('.wlp-c.up, .wlp-c.dn').length });
  }
  window.msChartFit = () => ({ on: H.hasAttribute('data-chfit'), h: H.style.getPropertyValue('--ch-h'), mm: H.style.getPropertyValue('--mm-h'), av: H.style.getPropertyValue('--ch-av') });
})();
