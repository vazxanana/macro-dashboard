/* Studio (23 Dec 2026): puts the host's camera (a round picture in a corner), the pointer and the drawings on the shared screen, before the picture goes to the guests and the recorder (assets/studio.js, desk()). A worker, because the
   host is in another window during a class and the browser slows a hidden page down. The screen sends a frame only when something on it changes, so the camera's frames set the pace in between. */
(() => {
  'use strict';
  let scr = null, cam = null, hide = false, at = 'bl', big = false, w = null, cv = null, g = null, last = 0, told = false, late = false, ink = [], dot = null, lock = 0; const turn = { screen: 0, cam: 0 };
  const box = () => { const H = cv.height, d = Math.round(H * (big ? .3 : .2)), m = Math.round(H * .025), x = at[1] === 'l' ? m : cv.width - m - d, y = at[0] === 't' ? m : H - m - d; return { x, y, d }; };
  function face() {
    const { x, y, d } = box(), W = cam.displayWidth, H = cam.displayHeight, s = Math.min(W, H); g.save(); g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2 - 1, 0, 7); g.clip(); g.drawImage(cam, (W - s) / 2, (H - s) / 2, s, s, x, y, d, d); g.restore();
    g.lineWidth = Math.max(2, d / 70); g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2 - 1 - g.lineWidth / 2, 0, 7); g.stroke();
  }
  // the drawings: places are parts of the picture (0 to 1), each line has a dark edge so it reads on a light chart and on a dark one
  const INK = ['#ffd23f', '#ff5a5f', '#27d08f'];
  function marks() {
    const W = cv.width, H = cv.height, w = Math.max(3, H * .0045); g.save(); g.lineCap = g.lineJoin = 'round';
    const line = (c) => { g.lineWidth = w * 1.9; g.strokeStyle = 'rgba(8,10,14,.6)'; g.stroke(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    for (const m of ink) {
      const o = m.o == null ? 1 : m.o, c = INK[m.c] || INK[0], p = m.p.map(([x, y]) => [x * W, y * H]), [a, b] = [p[0], p[p.length - 1]]; g.globalAlpha = o; g.beginPath();   // o: a drawing on its way out
      if (m.k === 'box') { const r = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; g.rect(...r); g.globalAlpha = .18 * o; g.fillStyle = c; g.fill(); g.globalAlpha = o; line(c); }
      else if (m.k === 'arrow') { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), h = Math.min(w * 6, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2); g.moveTo(...a); g.lineTo(...b); for (const s of [2.6, -2.6]) { g.moveTo(...b); g.lineTo(b[0] + Math.cos(t + s) * h, b[1] + Math.sin(t + s) * h); } line(c); }
      else { g.moveTo(...a); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(b[0] + .01, b[1]); line(c); }
    }
    g.globalAlpha = 1; if (dot) { const x = dot[0] * W, y = dot[1] * H, r = Math.max(7, H * .011); g.beginPath(); g.arc(x, y, r * 2.1, 0, 7); g.fillStyle = 'rgba(255,59,48,.28)'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#ff3b30'; g.fill(); g.lineWidth = Math.max(2, r / 4); g.strokeStyle = '#fff'; g.stroke(); }
    g.restore();
  }
  // while recording (`lock`) the picture keeps its shape: another window, or the same one in another size, is put in the middle at its full sharpness. A file has one shape, and some players would stretch the rest
  const size = (W, H) => { if (!lock || Math.abs(W / H - lock) < .004) return [W, H]; return W / H > lock ? [W, 2 * Math.round(W / lock / 2)] : [2 * Math.round(H * lock / 2), H]; };
  function send(whole) {
    if (!scr || !w) return; if (w.desiredSize <= 0) { if (!late) { late = true; w.ready.then(() => { late = false; send(true); }, () => {}); } return; }   // the last change of a still screen is never lost
    const sw = scr.displayWidth, sh = scr.displayHeight, [W, H] = size(sw, sh), bars = W - sw > 1 || H - sh > 1; if (!cv || cv.width !== W || cv.height !== H) { cv = new OffscreenCanvas(W, H); g = cv.getContext('2d', { alpha: false }); whole = true; }
    if (bars) { g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H); g.drawImage(scr, Math.round((W - sw) / 2), Math.round((H - sh) / 2), sw, sh); } else if (whole || ink.length || dot) g.drawImage(scr, 0, 0, W, H); else { const { x, y, d } = box(), k = scr.displayWidth / W; g.drawImage(scr, x * k, y * k, d * k, d * k, x, y, d, d); }
    if (cam && !hide) face(); if (ink.length || dot) marks(); last = performance.now(); const f = new VideoFrame(cv, { timestamp: Math.round(last * 1000) }); w.write(f).catch(() => f.close()); if (!told) { told = true; postMessage('on'); }
  }
  async function read(kind, stream) {
    const my = ++turn[kind], r = stream.getReader(); for (;;) { const { value: f, done } = await r.read(); if (done) return; if (my !== turn[kind]) { f.close(); r.cancel().catch(() => {}); return; }
      if (kind === 'screen') { if (scr) scr.close(); scr = f; send(true); } else { if (cam) cam.close(); cam = f; if (performance.now() - last > 25) send(false); } }
  }
  onmessage = (e) => { const m = e.data; if (m.out) w = m.out.getWriter(); if (m.lock !== undefined) { lock = m.lock && cv ? cv.width / cv.height : 0; send(true); } if (m.at) { at = m.at; big = m.big; send(true); } if (m.hide !== undefined) { hide = m.hide; if (hide) { turn.cam++; if (cam) cam.close(); cam = null; } send(true); } if (m.screen) read('screen', m.screen); if (m.cam) read('cam', m.cam);
    if (m.ink) { ink = m.ink; send(true); } if (m.last) { ink[ink.length - 1] = m.last; send(true); } if (m.dot !== undefined) { dot = m.dot; send(true); } };
  setInterval(() => { if (performance.now() - last > 900) send(true); }, 300);   // a still screen: the recorder still gets a picture each second, so its file keeps its length and its cut points
})();
