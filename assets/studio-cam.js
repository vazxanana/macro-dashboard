/* Studio (23 Dec 2026): puts the host's camera as a round picture in a corner of the shared screen, before the picture goes to the guests and the recorder (assets/studio.js, camera()). A worker, because the
   host is in another window during a class and the browser slows a hidden page down. The screen sends a frame only when something on it changes, so the camera's frames set the pace in between. */
(() => {
  'use strict';
  let scr = null, cam = null, hide = false, at = 'bl', big = false, w = null, cv = null, g = null, last = 0, told = false, late = false; const turn = { screen: 0, cam: 0 };
  const box = () => { const H = cv.height, d = Math.round(H * (big ? .3 : .2)), m = Math.round(H * .025), x = at[1] === 'l' ? m : cv.width - m - d, y = at[0] === 't' ? m : H - m - d; return { x, y, d }; };
  function face() {
    const { x, y, d } = box(), W = cam.displayWidth, H = cam.displayHeight, s = Math.min(W, H); g.save(); g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2 - 1, 0, 7); g.clip(); g.drawImage(cam, (W - s) / 2, (H - s) / 2, s, s, x, y, d, d); g.restore();
    g.lineWidth = Math.max(2, d / 70); g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2 - 1 - g.lineWidth / 2, 0, 7); g.stroke();
  }
  function send(whole) {
    if (!scr || !w) return; if (w.desiredSize <= 0) { if (!late) { late = true; w.ready.then(() => { late = false; send(true); }, () => {}); } return; }   // the last change of a still screen is never lost
    const W = scr.displayWidth, H = scr.displayHeight; if (!cv || cv.width !== W || cv.height !== H) { cv = new OffscreenCanvas(W, H); g = cv.getContext('2d', { alpha: false }); whole = true; }
    if (whole) g.drawImage(scr, 0, 0, W, H); else { const { x, y, d } = box(), k = scr.displayWidth / W; g.drawImage(scr, x * k, y * k, d * k, d * k, x, y, d, d); }
    if (cam && !hide) face(); last = performance.now(); const f = new VideoFrame(cv, { timestamp: Math.round(last * 1000) }); w.write(f).catch(() => f.close()); if (!told && cam) { told = true; postMessage('on'); }
  }
  async function read(kind, stream) {
    const my = ++turn[kind], r = stream.getReader(); for (;;) { const { value: f, done } = await r.read(); if (done) return; if (my !== turn[kind]) { f.close(); r.cancel().catch(() => {}); return; }
      if (kind === 'screen') { if (scr) scr.close(); scr = f; send(true); } else { if (cam) cam.close(); cam = f; if (performance.now() - last > 25) send(false); } }
  }
  onmessage = (e) => { const m = e.data; if (m.out) w = m.out.getWriter(); if (m.at) { at = m.at; big = m.big; send(true); } if (m.hide !== undefined) { hide = m.hide; if (hide) { turn.cam++; if (cam) cam.close(); cam = null; } send(true); } if (m.screen) read('screen', m.screen); if (m.cam) read('cam', m.cam); };
})();
