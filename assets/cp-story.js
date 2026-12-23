/* Charts Pro: a 15-second clip of today's move, upright, ready to post (23 Dec 2026, from "Do all"). The frames are drawn here on a canvas from the
   candles alone (never a screenshot, so no trade, note or drawing can get into it) and recorded by the browser itself; nothing is uploaded.
   scene() is pure: tests/cp-ideas.test.mjs. window.CPStory = { open(host, anchor), draw } */
(function (root) {
  'use strict';
  const SECS = 15, W = 1080, H = 1920;
  // the day in play: the UTC day of the last candle, or the last 24 hours when that day has only just begun
  function dayOf(B) { if (!B.length) return []; const last = B[B.length - 1].time, d = Math.floor(last / 86400) * 86400; let L = B.filter((b) => b.time >= d); if (L.length < 24) L = B.filter((b) => b.time > last - 86400); return L; }
  // what is on screen at second t: how many candles, the price that counts, and which words
  function scene(L, t) {
    const n = L.length, k = t < 2 ? 0 : t > 11.5 ? 1 : (t - 2) / 9.5, e = k * k * (3 - 2 * k), at = Math.max(1, Math.min(n, Math.round(1 + e * (n - 1)))), S = L.slice(0, at), o = L[0].open, b = S[S.length - 1];
    let hi = 0, lo = 0; S.forEach((x, i) => { if (x.high > S[hi].high) hi = i; if (x.low < S[lo].low) lo = i; }); return { at, hi, lo, price: b.close, ch: b.close - o, pct: 100 * (b.close / o - 1), intro: Math.min(1, t / 0.7), end: Math.max(0, Math.min(1, (t - 11.7) / 0.8)) };
  }
  function draw(g, D, t) {
    const L = D.L, s = scene(L, t), up = s.ch >= 0, ink = '#f4f1ea', dim = 'rgba(244,241,234,.62)', win = '#36c2a0', loss = '#f0616d', c = up ? win : loss, f = (w, z) => `${w} ${z}px Inter, system-ui, sans-serif`, px = (v) => v.toLocaleString('en-US', { minimumFractionDigits: D.dec, maximumFractionDigits: D.dec }), sg = (v, d) => (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#101a2b'); bg.addColorStop(1, '#070b13'); g.fillStyle = bg; g.fillRect(0, 0, W, H); const gl = g.createRadialGradient(W / 2, 980, 60, W / 2, 980, 900); gl.addColorStop(0, up ? 'rgba(54,194,160,.16)' : 'rgba(240,97,109,.16)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.globalAlpha = s.intro; g.fillStyle = dim; g.font = f(500, 40); g.fillText(D.date, 84, 236); g.fillStyle = ink; g.font = f(700, 108); g.fillText(D.name + ' today', 78, 352, W - 160); g.globalAlpha = 1;
    g.fillStyle = ink; g.font = f(600, 92); g.fillText(px(s.price), 80, 500); g.fillStyle = c; g.font = f(600, 50); g.fillText(`${sg(s.ch, D.dec)}   ${sg(s.pct, 2)}%`, 84, 576);
    const x0 = 84, x1 = W - 84, y0 = 700, y1 = 1440, hi = Math.max(...L.map((b) => b.high)), lo = Math.min(...L.map((b) => b.low)), r = hi - lo || 1, X = (i) => x0 + (i + 0.5) * (x1 - x0) / L.length, Y = (v) => y1 - (v - lo) / r * (y1 - y0), w = Math.max(2, (x1 - x0) / L.length * 0.62);
    g.strokeStyle = 'rgba(244,241,234,.22)'; g.lineWidth = 2; g.setLineDash([4, 12]); g.beginPath(); g.moveTo(x0, Y(L[0].open)); g.lineTo(x1, Y(L[0].open)); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < s.at; i++) { const b = L[i]; g.fillStyle = b.close >= b.open ? win : loss; g.fillRect(X(i) - 1.25, Y(b.high), 2.5, Math.max(2, Y(b.low) - Y(b.high))); const a = Y(Math.max(b.open, b.close)); g.fillRect(X(i) - w / 2, a, w, Math.max(2.5, Y(Math.min(b.open, b.close)) - a)); }
    const hx = X(s.at - 1), hy = Y(s.price); g.fillStyle = c; g.globalAlpha = 0.25; g.beginPath(); g.arc(hx, hy, 24 + 6 * Math.sin(t * 6), 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(hx, hy, 10, 0, 7); g.fill();
    if (t > 3) for (const [i, v, dy, nm] of [[s.hi, L[s.hi].high, -26, 'High'], [s.lo, L[s.lo].low, 54, 'Low']]) { g.fillStyle = dim; g.font = f(500, 36); g.textAlign = X(i) < 300 ? 'left' : X(i) > W - 300 ? 'right' : 'center'; g.fillText(`${nm} ${px(v)}`, X(i), Y(v) + dy); }
    g.textAlign = 'left'; if (s.end) { g.globalAlpha = s.end; g.fillStyle = ink; g.font = f(600, 58); g.fillText(D.line, 84, 1590, W - 168); g.fillStyle = dim; g.font = f(500, 40); g.fillText('Free live chart: aureumdesk.co.uk/pro', 84, 1660, W - 168); g.globalAlpha = 1; }
    g.fillStyle = dim; g.font = f(600, 34); g.fillText('Aureum Desk', 84, 1800); g.textAlign = 'right'; g.font = f(400, 30); g.fillText('Prices only, not advice', W - 84, 1800); g.textAlign = 'left'; g.fillStyle = 'rgba(244,241,234,.16)'; g.fillRect(84, 1838, W - 168, 4); g.fillStyle = c; g.fillRect(84, 1838, (W - 168) * Math.min(1, t / SECS), 4);
  }
  const lineOf = (name, L) => { const o = L[0].open, c = L[L.length - 1].close, hi = Math.max(...L.map((b) => b.high)), lo = Math.min(...L.map((b) => b.low)), p = 100 * (c / o - 1), pos = (c - lo) / (hi - lo || 1); return `${name} is ${Math.abs(p) < 0.05 ? 'where it started' : (p > 0 ? 'up ' : 'down ') + Math.abs(p).toFixed(2) + '%'}${pos > 0.85 ? ', near its high' : pos < 0.15 ? ', near its low' : ''}.`; };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { dayOf, scene, lineOf, draw, SECS, W, H }; return; }

  const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  async function open(host, anchor) {
    const c = host.act(), k = host.S.cells[c.i].k, m = host.C.BY[k], P = host.openPop('<h3>A clip of today</h3><p role="status">Reading today\'s candles…</p>', anchor, 'menu exp clip'), here = () => !P.hidden && P.classList.contains('clip'); P.setAttribute('aria-label', 'A clip of today');
    let B = []; try { B = await host.bars(k, '5m', 'n=600'); } catch (e) {} if (!here()) return; const L = dayOf(B); if (L.length < 12) { P.innerHTML = '<h3>A clip of today</h3><p>There are too few candles today for a clip. Try again later.</p>'; return; }
    const name = m.name.replace(/ \(.*/, '').replace(' / ', ' against '), D = { L, dec: m.dec, name, line: lineOf(name, L), date: new Date(L[L.length - 1].time * 1000).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }) };
    const type = root.MediaRecorder && TYPES.find((t) => MediaRecorder.isTypeSupported(t)); P.innerHTML = `<h3>A clip of today</h3><div class="cv"></div><p class="st" role="status">${type ? 'It takes 15 seconds to make. Keep this page open.' : 'This browser cannot record a clip. Chrome, Edge or Safari can.'}</p>${type ? '<button type="button" class="om" data-rec>Make the clip</button>' : ''}<p class="cx-f">Made on your device from the prices alone. Nothing is uploaded.</p>`;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', D.line); P.querySelector('.cv').append(cv); const g = cv.getContext('2d'); await (document.fonts ? document.fonts.ready : 0); draw(g, D, SECS); let on = false;
    P.onclick = async (e) => {
      if (e.target.closest('[data-rec]') && !on) { on = true; const st = P.querySelector('.st'), b = P.querySelector('[data-rec]'); b.disabled = true; const rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 }), parts = []; rec.ondataavailable = (x) => { if (x.data.size) parts.push(x.data); };
        const t0 = performance.now(); rec.start(500); const iv = setInterval(() => { const t = (performance.now() - t0) / 1000; draw(g, D, Math.min(SECS, t)); const s = `Making it: ${Math.max(0, Math.ceil(SECS - t))} seconds left`; if (st.textContent !== s) st.textContent = s; if (!here() || t >= SECS + 0.15) { clearInterval(iv); rec.stop(); } }, 1000 / 30);
        rec.onstop = () => { on = false; if (!here()) { host.note('The clip was stopped: its window was closed.'); return; } const ext = /mp4/.test(type) ? 'mp4' : 'webm', file = new File(parts, `${k}-${new Date(L[L.length - 1].time * 1000).toISOString().slice(0, 10)}.${ext}`, { type: type.split(';')[0] }), u = URL.createObjectURL(file), v = document.createElement('video'); Object.assign(v, { src: u, controls: true, loop: true, muted: true, playsInline: true, autoplay: true }); P.querySelector('.cv').replaceChildren(v);
          st.textContent = 'Ready.' + (ext === 'webm' ? ' This browser makes WebM files; some apps want MP4, which Safari and newer Chrome make.' : ''); const a = document.createElement('a'); a.className = 'om'; a.href = u; a.download = file.name; a.textContent = 'Save the clip'; b.replaceWith(a); if (navigator.canShare && navigator.canShare({ files: [file] })) { const s = document.createElement('button'); s.type = 'button'; s.className = 'om'; s.textContent = 'Share it'; s.onclick = () => navigator.share({ files: [file] }).catch(() => {}); a.after(s); } host.placePop(); }; }
    }; host.placePop();
  }
  root.CPStory = { open, draw };
})(typeof window !== 'undefined' ? window : globalThis);
