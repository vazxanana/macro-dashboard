/* Charts Pro live room, on the page (23 Dec 2026, from "Do all"). The owner starts it from Explore: the chart in use, its lines, the pointer and, with the
   microphone on, their voice go to members who open /pro?live=1. A watcher's own charts are not changed and nothing is recorded. The room itself:
   cloudflare/src/live-room.mjs. window.CPLive = { open(host, anchor), watch(host, bar) } */
(function (root) {
  'use strict';
  const RATE = 16000, un = (b) => { b = ~b & 255; const e = (b >> 4) & 7, v = ((((b & 15) << 3) + 132) << e) - 132; return (b & 128 ? -v : v) / 32768; };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { un }; return; }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // one socket that comes back by itself: a ticket for each try, longer waits after each failure
  function link(on) {
    let ws = null, dead = false, tries = 0, timer = 0; const X = { host: false, send: (m) => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 2e5) ws.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); }, stop: () => { dead = true; clearTimeout(timer); if (ws) ws.close(); }, up: () => !!ws && ws.readyState === 1 };
    const again = () => { if (dead) return; clearTimeout(timer); timer = setTimeout(go, Math.min(30000, 1000 * 2 ** tries++)); };
    async function go() {
      let j = null, code = 0; try { const r = await fetch('/api/live-room', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }); code = r.status; j = await r.json(); } catch (e) {} if (dead) return;
      if (!j || !j.ticket) { if (code && code !== 429 && code < 500) { dead = true; on.fail((j && j.error) || 'The live room could not be opened.'); } else { if (tries > 2) on.fail((j && j.error) || 'The live room cannot be reached. Trying again…'); again(); } return; } X.host = j.host;
      ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/live-ws?t=' + encodeURIComponent(j.ticket)); ws.binaryType = 'arraybuffer'; ws.onopen = () => { tries = 0; on.open(X); };
      ws.onmessage = (e) => { if (typeof e.data !== 'string') { if (on.sound) on.sound(e.data); return; } let m; try { m = JSON.parse(e.data); } catch (x) { return; } on.msg(m, X); }; ws.onclose = (e) => { if (e.code === 4000 || e.code === 4001) { dead = true; on.fail(e.code === 4000 ? 'The live room was opened in another tab.' : 'The live room is full.'); return; } if (!dead) { on.down(); again(); } };
    }
    go(); return X;
  }

  // ---- the owner's side ----
  let RUN = null;
  function start(H) {
    const st = { n: 0, names: [], mic: null, state: 'Opening…', last: '', off: [] }; const tell = () => { if (st.draw) st.draw(); badge(); };
    const push = (force) => { const v = H.sight(), t = JSON.stringify(v); if (!force && t === st.last) return; st.last = t; L.send({ t: 'view', v }); };
    const L = link({ open: () => { st.state = 'Live'; tell(); }, msg: (m) => { if (m.t === 'on') { push(true); if (st.mic) L.send({ t: 'mic', on: true }); } if (m.t === 'who') { st.n = m.n; st.names = m.names || []; tell(); } if (m.t === 'big') H.note('There are too many drawings on this chart to share it.'); }, down: () => { st.state = 'Reconnecting…'; tell(); }, fail: (t) => { st.state = t; tell(); if (!/again/.test(t)) stop(false); H.note(t); } });
    const iv = setInterval(() => push(false), 250); st.off.push(() => clearInterval(iv)); let cq = 0; const seen = new Set();
    const wire = () => { const c = H.act(); if (!c || seen.has(c.i)) return; seen.add(c.i); const f = (p) => { if (!RUN || H.act() !== c || performance.now() - cq < 80) return; cq = performance.now(); const y = p && p.point ? c.series.coordinateToPrice(p.point.y) : null; L.send({ t: 'cur', x: p && p.time != null ? p.time - H.tzOf(c) : null, p: y }); }; c.chart.subscribeCrosshairMove(f); st.off.push(() => c.chart.unsubscribeCrosshairMove(f)); }; wire(); const wv = setInterval(wire, 1000); st.off.push(() => clearInterval(wv));
    const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'cp-onair'; chip.onclick = () => open(H, chip); document.body.append(chip); st.off.push(() => chip.remove());
    const badge = () => { chip.innerHTML = `<i aria-hidden="true"></i>${st.state === 'Live' ? `Live, ${st.n} watching${st.mic ? ', mic on' : ''}` : esc(st.state)}`; };
    RUN = { L, st }; badge();
  }
  async function mic(H, on) {
    const st = RUN && RUN.st; if (!st) return; if (!on) { if (st.mic) { st.mic.s.getTracks().forEach((t) => t.stop()); st.mic.a.close(); st.mic = null; } RUN.L.send({ t: 'mic', on: false }); return; }
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), a = new AudioContext(); try { await a.audioWorklet.addModule('/assets/cp-voice-worklet.js'); } catch (e) { s.getTracks().forEach((t) => t.stop()); a.close(); throw e; }
    if (!RUN) { s.getTracks().forEach((t) => t.stop()); a.close(); return; } const w = new AudioWorkletNode(a, 'cp-voice'), g = a.createGain(); g.gain.value = 0; w.port.onmessage = (e) => { if (RUN) RUN.L.send(e.data); }; a.createMediaStreamSource(s).connect(w); w.connect(g).connect(a.destination); st.mic = { s, a }; RUN.L.send({ t: 'mic', on: true });
  }
  function stop(say, H) { if (!RUN) return; const R = RUN; if (R.st.mic) { R.st.mic.s.getTracks().forEach((t) => t.stop()); R.st.mic.a.close(); } R.L.stop(); R.st.off.forEach((f) => f()); RUN = null; if (say) H.note('The live room is closed.'); }
  function open(H, anchor) {
    if (H.user !== 'owner') { const P = H.openPop('<h3>Live room</h3><p>When the desk is live you see its chart move, with its lines and voice. Your own charts are not changed.</p><button type="button" class="om" data-w>Go to the live room</button>', anchor, 'menu exp'); P.onclick = (e) => { if (e.target.closest('[data-w]')) location.href = '/pro?live=1'; }; return; }
    const P = H.openPop('', anchor, 'menu exp liver'); P.setAttribute('aria-label', 'Live room'); const url = location.origin + '/pro?live=1';
    const draw = () => { if (P.hidden || !P.classList.contains('liver')) return; const s = RUN && RUN.st; P.innerHTML = `<h3>Live room</h3>${s ? `<p role="status"><b>${esc(s.state)}</b>${s.state === 'Live' ? ` · ${s.n} watching${s.names.length ? ': ' + s.names.map(esc).join(', ') : ''}` : ''}</p><button type="button" role="switch" aria-checked="${!!s.mic}" data-mic><b>Microphone</b><small>${s.mic ? 'Members can hear you' : 'Off. Nobody hears you'}</small><i aria-hidden="true"></i></button><button type="button" data-cp><b>Copy the link for members</b><small>${esc(url)}</small></button><button type="button" class="om" data-end>End the live room</button>`
      : '<p>Members with the link see the chart you are on as it moves: market, zoom, indicators, the lines on it and your pointer. Your trades and account are not sent.</p><button type="button" class="om" data-go>Go live</button>'}<p class="cx-f">Only signed-in members can watch. Nothing is recorded. A replay stays on your own screen.</p>`; H.placePop(); };
    P.onclick = async (e) => { if (e.target.closest('[data-go]')) start(H); else if (e.target.closest('[data-end]')) stop(true, H); else if (e.target.closest('[data-mic]')) { try { await mic(H, !RUN.st.mic); } catch (x) { H.note(x && x.name === 'NotAllowedError' ? 'The microphone is blocked for this site. Allow it in the browser.' : 'The microphone did not start.'); } } else if (e.target.closest('[data-cp]')) { navigator.clipboard.writeText(url).then(() => H.note('The link is copied.'), () => H.note(url)); return; } else return; if (RUN) RUN.st.draw = draw; draw(); };
    if (RUN) RUN.st.draw = draw; draw();
  }

  // ---- a member's side ----
  function watch(H) {
    const el = document.createElement('div'); el.className = 'cp-vw cp-lv'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Live room'); el.innerHTML = '<span role="status"><b>Live room</b> <em>Connecting…</em></span><button type="button" data-s aria-pressed="false" hidden>Sound on</button><button type="button" data-f aria-pressed="true" hidden>Following</button><a href="/pro">My charts</a>'; H.barAfter(el);
    const said = el.querySelector('em'), sb = el.querySelector('[data-s]'), fb = el.querySelector('[data-f]'), dot = document.createElement('i'); dot.className = 'cp-dot'; dot.hidden = true; dot.setAttribute('aria-hidden', 'true'); let live = false, n = 0, mic = false, view = null, follow = true, a = null, at = 0, cur = null, why = '';
    const show = () => { const t = why || (!live ? 'The desk is not live right now. This page starts by itself when it is.' : `The desk is live, ${n} watching${mic ? '. The microphone is on' : ''}.`); if (said.textContent !== t) said.textContent = t; el.classList.toggle('on', live && !why); sb.hidden = !live; fb.hidden = !live; sb.textContent = a ? 'Sound off' : 'Sound on'; sb.setAttribute('aria-pressed', !!a); fb.textContent = follow ? 'Following' : 'Follow again'; fb.setAttribute('aria-pressed', follow); if (!live) dot.hidden = true; };
    const put = () => { if (view && follow) H.follow(view); }, point = () => { const c = H.act(); if (!c || !cur || cur.x == null || cur.p == null || !follow) { dot.hidden = true; return; } if (dot.parentNode !== H.shell(c)) H.shell(c).append(dot); const x = c.chart.timeScale().timeToCoordinate(cur.x + H.tzOf(c)), y = c.series.priceToCoordinate(cur.p); dot.hidden = x == null || y == null; if (!dot.hidden) dot.style.transform = `translate(${c.host.offsetLeft + x}px,${c.host.offsetTop + y}px)`; };
    const L = link({ open: () => { why = ''; if (a) L.send({ t: 'ear', on: true }); show(); }, down: () => { why = 'Reconnecting…'; show(); }, fail: (t) => { why = t; show(); }, msg: (m) => { if (m.t === 'hello') { live = m.live; mic = !!m.mic; view = m.view; put(); } else if (m.t === 'over') { live = false; view = null; cur = null; } else if (m.t === 'who') n = m.n; else if (m.t === 'mic') mic = m.on; else if (m.t === 'view') { view = m.v; put(); point(); return; } else if (m.t === 'cur') { cur = m; point(); return; } show(); },
      sound: (b) => { if (!a || a.state !== 'running') return; const u = new Uint8Array(b), f = a.createBuffer(1, u.length, RATE), d = f.getChannelData(0); for (let i = 0; i < u.length; i++) d[i] = un(u[i]); const s = a.createBufferSource(); s.buffer = f; s.connect(a.destination); if (at < a.currentTime + 0.03 || at > a.currentTime + 1.5) at = a.currentTime + 0.22; s.start(at); at += f.duration; } });
    sb.onclick = () => { if (a) { a.close(); a = null; L.send({ t: 'ear', on: false }); } else { a = new AudioContext(); a.resume(); at = 0; L.send({ t: 'ear', on: true }); } show(); }; fb.onclick = () => { follow = !follow; put(); point(); show(); };
    // a watcher who moves the chart by hand looks around by themselves until they follow again
    const hand = (e) => { if (live && follow && e.isTrusted !== false && e.target.closest && e.target.closest('.cp-host, canvas')) { follow = false; show(); point(); } }; const grid = document.getElementById('cp-grid'); grid.addEventListener('wheel', hand, { passive: true }); grid.addEventListener('pointerdown', hand); show();
  }
  root.CPLive = { open, watch, live: () => !!RUN };
})(typeof window !== 'undefined' ? window : globalThis);
