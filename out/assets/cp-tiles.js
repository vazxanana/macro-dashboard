/* Pine tiles on Charts Pro (24 Dec 2026): the tables and small charts a script shows beside the chart (tile.table, tile.chart), in a panel under it.
   The engine (assets/ms-script.js) hands over plain values; this file formats and draws them, always as text, never as HTML from a script. */
(function (root) {
  'use strict';
  const num = Number.isFinite, two = (n) => String(n).padStart(2, '0'), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const group = (s) => { const [a, b] = s.split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : ''); };
  const minus = (s) => s.replace(/^-/, '\u2212').replace(/^\u2212([0.,]*%?)$/, '$1');
  // one value in one of Pine's six formats; ms = a time in milliseconds, off = the clock's shift in seconds
  function format(v, kind, dp, off) {
    if (typeof v === 'string') return v;
    if (!num(v)) return '\u2205';
    if (kind === 'percent') return minus(group(v.toFixed(dp ?? 2)) + '%');
    if (kind === 'volume') { const a = Math.abs(v), k = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, '']; return minus(String(+(v / k[0]).toFixed(2)) + k[1]); }
    if (kind === 'date' || kind === 'time' || kind === 'datetime') {
      const d = new Date(v + (off || 0) * 1000); if (!num(d.getTime())) return '\u2205';
      const day = d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(), at = two(d.getUTCHours()) + ':' + two(d.getUTCMinutes());
      return kind === 'date' ? day : kind === 'time' ? at : day + ', ' + at;
    }
    if (kind === 'price') return minus(group(v.toFixed(dp ?? 2)));
    return minus(String(v));
  }
  // the rows of a tile table as a grid of cells; a sort compares the values, not what is shown, and empty ones stay last
  function grid(t, sort) {
    const cols = t.headers ? t.headers.length : t.cells.reduce((m, c) => Math.max(m, c.x + 1), 0), rows = t.cells.reduce((m, c) => Math.max(m, c.y + 1), 0);
    const out = Array.from({ length: rows }, () => new Array(cols).fill(null)); for (const c of t.cells) if (c.x < cols) out[c.y][c.x] = c;
    if (sort) out.sort((a, b) => { const p = a[sort.x]?.v ?? null, q = b[sort.x]?.v ?? null; if (p === null || q === null) return (p === null) - (q === null);
      return sort.dir * (typeof p === 'number' && typeof q === 'number' ? p - q : String(p) < String(q) ? -1 : String(p) > String(q) ? 1 : 0); });
    return { cols, rows: out };
  }
  // round steps for the value axis
  function ticks(lo, hi, n) {
    if (!(hi > lo)) return [lo]; const raw = (hi - lo) / Math.max(1, n), p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find((q) => q * p >= raw) * p, out = [];
    for (let v = Math.ceil(lo / s) * s; v <= hi + s * 1e-9 && out.length < 20; v += s) out.push(Math.abs(v) < s * 1e-9 ? 0 : v); return out;
  }
  // the values in view: columns and areas with a base keep that base in the picture
  function span(t, a, z) {
    let lo = Infinity, hi = -Infinity; const see = (v) => { if (num(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } };
    for (const p of t.plots) { let any = false; for (let i = a; i <= z; i++) if (num(p.y[i])) { see(p.y[i]); any = true; } if (any && p.style === 'columns') see(p.base ?? 0); else if (any && p.style === 'area') see(p.base); }
    if (lo > hi) return null; const pad = (hi - lo || Math.abs(hi) || 1) * 0.06; return [lo - pad, hi + pad];
  }
  const API = { format, grid, ticks, span };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  let box = null, list = [], pick = '', open = true, view = {}, clean = [], ctx = {}, last = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ink = (v) => (typeof v === 'string' && /^(?:#[a-f0-9]{3,8}|rgba?\([\d.,%\s]+\))$/i.test(v) ? v : null);
  // Pine's own rules: a tile's text is never see-through and its cell colour is at least half see-through
  const parts = (v) => { const h = /^#([a-f0-9]{6})([a-f0-9]{2})?$/i.exec(v || ''); if (h) return [parseInt(h[1].slice(0, 2), 16), parseInt(h[1].slice(2, 4), 16), parseInt(h[1].slice(4, 6), 16), h[2] ? parseInt(h[2], 16) / 255 : 1]; const m = /^rgba?\(([^)]+)\)$/i.exec(v || ''); if (!m) return null; const q = m[1].split(',').map(parseFloat); return [q[0], q[1], q[2], q[3] ?? 1]; };
  const solid = (v) => { const p = parts(ink(v)); return p ? `rgb(${p[0]},${p[1]},${p[2]})` : null; }, soft = (v) => { const p = parts(ink(v)); return p ? `rgba(${p[0]},${p[1]},${p[2]},${Math.min(0.5, p[3])})` : null; };

  function table(t, key) {
    const st = view[key] || (view[key] = { sort: null, off: new Set((t.headers || []).map((h, i) => (h.hidden ? i : -1)).filter((i) => i >= 0)) }), wrap = el('div', 'tl-scroll'), tb = el('table', t.grid ? 'tl-grid' : ''), g = grid(t, st.sort), shown = []; for (let i = 0; i < g.cols; i++) if (!st.off.has(i)) shown.push(i);
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', t.title);
    const isNum = (i) => g.rows.some((r) => typeof r[i]?.v === 'number');
    if (t.headers) {
      const tr = el('tr'); for (const i of shown) { const h = t.headers[i], th = el('th', isNum(i) ? 'n' : ''); th.scope = 'col';
        if (h.sortable) { const on = st.sort?.x === i, b = el('button', '', h.title); b.type = 'button'; b.append(el('i', '', on ? (st.sort.dir > 0 ? '\u2191' : '\u2193') : '\u2195')); th.setAttribute('aria-sort', on ? (st.sort.dir > 0 ? 'ascending' : 'descending') : 'none');
          b.dataset.sort = i; b.addEventListener('click', () => { st.sort = on ? (st.sort.dir < 0 ? { x: i, dir: 1 } : null) : { x: i, dir: -1 }; draw(); box.querySelector(`[data-key="${key}"] [data-sort="${i}"]`)?.focus(); }); th.append(b); } else th.textContent = h.title; tr.append(th); }
      const hd = el('thead'); hd.append(tr); tb.append(hd);
    }
    const bd = el('tbody'); for (const r of g.rows) { const tr = el('tr'); for (const i of shown) { const c = r[i], n = typeof c?.v === 'number', td = el('td', n || (c && c.v === null && isNum(i)) ? 'n' : '');
      if (c) { td.textContent = c.v === null ? (isNum(i) ? '\u2205' : '') : t.headers ? format(c.v, t.headers[i].format, t.headers[i].format === 'price' ? ctx.dp : undefined, 0) : typeof c.v === 'number' ? minus(String(c.v)) : c.v; if (solid(c.ink)) td.style.color = solid(c.ink); if (soft(c.bg)) td.style.background = soft(c.bg); if (c.tip) td.title = c.tip; } tr.append(td); } bd.append(tr); }
    tb.append(bd); wrap.append(tb); if (!g.rows.length) wrap.append(el('p', 'tl-none', 'No rows yet.'));
    return wrap;
  }
  function columns(t, key) {
    const st = view[key], d = el('details', 'tl-cols'), s = el('summary', '', 'Columns'), m = el('div'); d.append(s, m); d.open = !!st.menu; d.addEventListener('toggle', () => { st.menu = d.open; });
    t.headers.forEach((h, i) => { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = !st.off.has(i); c.addEventListener('change', () => { if (c.checked) st.off.delete(i); else st.off.add(i); draw(); }); l.append(c, document.createTextNode(h.title || 'Column ' + (i + 1))); m.append(l); }); return d;
  }
  function chart(t, key) {
    const st = view[key] || (view[key] = { a: 0, z: null }), wrap = el('div', 'tl-chart'), cv = el('canvas'), said = el('p', 'tl-read'), N = t.x.length; wrap.append(cv, said);
    cv.tabIndex = 0; cv.setAttribute('role', 'img'); const fy = (v) => format(v, t.yFormat, t.yFormat === 'volume' ? undefined : t.precision), fx = (v) => (t.xFormat ? format(v, t.xFormat, undefined, ctx.off) : minus(String(+(+v).toFixed(8))));
    const lastOf = (p) => { for (let i = p.y.length - 1; i >= 0; i--) if (num(p.y[i])) return p.y[i]; return null; };
    cv.setAttribute('aria-label', t.title + '. ' + (N ? `${N} values from ${fx(t.x[0])} to ${fx(t.x[N - 1])}. ` : 'No values yet. ') + t.plots.map((p) => (p.title || 'Line') + ', last ' + fy(lastOf(p))).join('; '));
    const range = () => { const z = st.z == null ? N - 1 : Math.min(N - 1, st.z), a = Math.max(0, Math.min(st.z == null ? 0 : st.a, z)); return [a, z]; };
    let hover = null, geo = null;
    function paint() {
      const w = wrap.clientWidth, h = cv.clientHeight; if (!w || !h) return; const k = Math.min(3, root.devicePixelRatio || 1); cv.width = Math.round(w * k); cv.height = Math.round(h * k); const x = cv.getContext('2d'), cs = getComputedStyle(box), dim = cs.getPropertyValue('--au-ink-2').trim() || '#888', line = cs.getPropertyValue('--au-line').trim() || 'rgba(127,127,127,.25)';
      x.scale(k, k); x.font = '12px ' + (cs.fontFamily || 'system-ui'); const [a, z] = range(), R = N ? span(t, a, z) : null;
      if (!R) { x.fillStyle = dim; x.textAlign = 'center'; x.fillText(t.plots.length ? 'No values yet.' : 'This tile has no plot yet.', w / 2, h / 2); geo = null; say(null); return; }
      const T = ticks(R[0], R[1], Math.max(2, Math.floor((h - 28) / 34))), right = Math.min(w * 0.4, Math.max(...T.map((v) => x.measureText(fy(v)).width)) + 12), W = w - right, H = h - 22, step = W / (z - a + 1), X = (i) => (i - a + 0.5) * step, Y = (v) => H - ((v - R[0]) / (R[1] - R[0])) * H;
      geo = { a, z, step, W }; x.lineWidth = 1; x.textBaseline = 'middle'; x.textAlign = 'left';
      for (const v of T) { const y = Math.round(Y(v)) + 0.5; x.strokeStyle = line; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); x.fillStyle = dim; if (y > 6 && y < H - 2) x.fillText(fy(v), W + 6, y); }
      const wide = Math.max(...[a, (a + z) >> 1, z].map((i) => x.measureText(fx(t.x[i])).width)) + 18, each = Math.max(1, Math.ceil(wide / step)); x.textAlign = 'center';
      for (let i = a + Math.floor((Math.min(each, z - a + 1) - 1) / 2); i <= z; i += each) { const s = fx(t.x[i]), m = x.measureText(s).width / 2; if (X(i) - m >= 0 && X(i) + m <= W) x.fillText(s, X(i), H + 12); }
      x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip();
      for (const p of t.plots) { const col = (i) => ink(p.cols[i]) || ink(p.color) || '#2962ff';
        if (p.style === 'columns') { const cols = t.plots.filter((q) => q.style === 'columns'), bw = Math.max(1, (step * 0.72) / cols.length), at = cols.indexOf(p), y0 = Y(p.base ?? 0); for (let i = a; i <= z; i++) if (num(p.y[i])) { const y = Y(p.y[i]); x.fillStyle = col(i); x.fillRect(X(i) - (bw * cols.length) / 2 + at * bw, Math.min(y, y0), Math.max(1, bw - (cols.length > 1 ? 1 : 0)), Math.max(1, Math.abs(y - y0))); } continue; }
        x.lineWidth = p.width; x.lineJoin = 'round'; x.setLineDash(p.dash === 'dashed' ? [6, 4] : p.dash === 'dotted' ? [2, 3] : []);
        for (let i = a; i <= z; i++) { if (!num(p.y[i])) continue; const j = i - 1, y = Y(p.y[i]);
          if (j < 0 || !num(p.y[j])) { if (i === N - 1 || !num(p.y[i + 1])) { x.fillStyle = col(i); x.beginPath(); x.arc(X(i), y, Math.max(1.5, p.width), 0, 7); x.fill(); } continue; }
          const y1 = Y(p.y[j]); if (p.style === 'area') { x.globalAlpha = 0.18; x.fillStyle = col(i); const b0 = p.base == null ? H : Y(p.base); x.beginPath(); x.moveTo(X(j), b0); x.lineTo(X(j), y1); x.lineTo(X(i), y); x.lineTo(X(i), b0); x.fill(); x.globalAlpha = 1; }
          }
        // one stroke for each stretch of one colour, so a dash pattern runs on through it
        let on = null; const end = () => { if (on !== null) x.stroke(); on = null; };
        for (let i = a + (a ? 0 : 1); i <= z; i++) { if (!num(p.y[i]) || !num(p.y[i - 1])) { end(); continue; } const q = col(i); if (q !== on) { end(); on = q; x.strokeStyle = q; x.beginPath(); x.moveTo(X(i - 1), Y(p.y[i - 1])); } if (p.style === 'stepline') x.lineTo(X(i), Y(p.y[i - 1])); x.lineTo(X(i), Y(p.y[i])); } end();
        x.setLineDash([]); }
      if (hover !== null && hover >= a && hover <= z) { x.strokeStyle = dim; x.lineWidth = 1; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(X(hover), 0); x.lineTo(X(hover), H); x.stroke(); x.setLineDash([]); }
      x.restore(); say(hover !== null && hover >= a && hover <= z ? hover : z);
    }
    function say(i) { said.replaceChildren(); if (i === null) return; said.append(el('b', '', fx(t.x[i]))); for (const p of t.plots) { const s = el('span'), d = el('i'); d.style.background = ink(p.cols[i]) || ink(p.color) || '#2962ff'; s.append(d, document.createTextNode((p.title ? p.title + ' ' : '') + fy(p.y[i]))); said.append(s); } }
    const at = (e) => { if (!geo) return null; const x = e.clientX - cv.getBoundingClientRect().left; return x > geo.W ? geo.z : Math.max(geo.a, Math.min(geo.z, geo.a + Math.floor(x / geo.step))); }, zoom = (mid, f) => { const [a, z] = range(), n = Math.round((z - a + 1) * f); if (n < 4 && f < 1) return; if (n >= N) { st.a = 0; st.z = null; } else { const b = Math.max(0, Math.min(N - n, Math.round(mid - ((mid - a) / Math.max(1, z - a)) * (n - 1)))); st.a = b; st.z = b + n - 1; } paint(); }, move = (d) => { const [a, z] = range(), n = z - a, b = Math.max(0, Math.min(N - 1 - n, a + d)); if (n < N - 1) { st.a = b; st.z = b + n; paint(); } };
    let drag = null; cv.addEventListener('pointermove', (e) => { if (drag && geo) { const d = Math.round((drag.x - e.clientX) / geo.step); if (d) { drag.x = e.clientX; move(d); } } hover = at(e); paint(); }); cv.addEventListener('pointerleave', () => { hover = null; paint(); });
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} }); for (const q of ['pointerup', 'pointercancel']) cv.addEventListener(q, () => { drag = null; });
    cv.addEventListener('wheel', (e) => { if (!geo) return; e.preventDefault(); zoom(at(e), e.deltaY > 0 ? 1.25 : 0.8); }, { passive: false }); cv.addEventListener('dblclick', () => { st.a = 0; st.z = null; paint(); });
    cv.addEventListener('keydown', (e) => { const [a, z] = range(), h = hover ?? z; const go = { ArrowLeft: () => { hover = Math.max(0, h - 1); if (hover < a) move(-1); }, ArrowRight: () => { hover = Math.min(N - 1, h + 1); if (hover > z) move(1); }, '+': () => zoom(h, 0.8), '=': () => zoom(h, 0.8), '-': () => zoom(h, 1.25), 0: () => { st.a = 0; st.z = null; } }[e.key]; if (!go || !N) return; e.preventDefault(); e.stopPropagation(); go(); paint(); });
    const ro = new ResizeObserver(paint); ro.observe(wrap); const mo = new MutationObserver(() => requestAnimationFrame(paint)); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-tint', 'class', 'style'] }); clean.push(() => { ro.disconnect(); mo.disconnect(); }); return wrap;
  }
  function draw() {
    clean.forEach((f) => f()); clean = []; const app = document.getElementById('cp-app'); if (!app) return;
    if (!list.length) { if (box) box.hidden = true; document.body.removeAttribute('data-tiles'); return; }
    if (!box) { box = el('section', 'cp-tl'); box.id = 'cp-tl'; box.setAttribute('aria-label', 'Pine tiles'); const g = document.getElementById('cp-grid'); g.after(box); try { open = localStorage.getItem('cp-tiles') !== 'shut'; } catch (e) {} }
    const keep = [...box.querySelectorAll('.tl-scroll')].map((q) => q.scrollTop), q = list.find((r) => r.id === pick) || list[0]; pick = q.id; box.hidden = false; box.dataset.open = open ? '1' : ''; document.body.dataset.tiles = open ? 'open' : 'shut'; box.replaceChildren();
    const h = el('header'), tog = el('button', 'tl-tog', open ? 'Hide' : 'Show'); tog.type = 'button'; tog.setAttribute('aria-expanded', String(open)); tog.addEventListener('click', () => { open = !open; try { localStorage.setItem('cp-tiles', open ? '' : 'shut'); } catch (e) {} draw(); box.querySelector('.tl-tog').focus(); });
    h.append(el('b', '', 'Tiles')); if (list.length > 1) { const s = el('select'); s.setAttribute('aria-label', 'Script'); for (const r of list) { const o = el('option', '', r.name); o.value = r.id; s.append(o); } s.value = pick; s.addEventListener('change', () => { pick = s.value; draw(); box.querySelector('select')?.focus(); }); h.append(s); } else h.append(el('span', '', q.name)); h.append(el('span', 'grow'), tog); box.append(h);
    if (!open) return; const row = el('div', 'tl-row'); box.append(row);
    q.tiles.slice(0, 3).forEach((t, i) => { const key = q.id + ':' + i + ':' + t.kind + ':' + (t.headers || []).length, a = el('article'), hd = el('div', 'tl-h'), body = t.kind === 'table' ? table(t, key) : chart(t, key); a.dataset.key = key; hd.append(el('h3', '', t.title)); if (t.description) hd.append(el('p', '', t.description)); if (t.kind === 'table' && t.headers) hd.append(columns(t, key)); a.append(hd, body); row.append(a); });
    [...box.querySelectorAll('.tl-scroll')].forEach((s, i) => { if (keep[i]) s.scrollTop = keep[i]; });
  }
  // rows: [{ id, name, tiles }] of the chart in use; nothing is drawn again while the scripts gave the same answer
  let wait = 0;
  API.set = (rows, c) => {
    const same = last && last.length === rows.length && rows.every((r, i) => r.tiles === last[i].tiles && r.name === last[i].name) && ctx.dp === c.dp && ctx.off === c.off; if (same) return; last = rows; ctx = c;
    const go = () => { wait = 0; list = last; draw(); }; if (wait) return; if (box && box.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') { wait = setTimeout(go, 1500); return; } wait = setTimeout(go, box && !box.hidden && rows.length ? 250 : 0);
  };
  root.CPTiles = API;
})(typeof window !== 'undefined' ? window : globalThis);
