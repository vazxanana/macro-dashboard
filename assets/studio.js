/* Studio (23 Dec 2026): share the screen, invite members, record, and keep the recordings by category. The picture and the sound go straight from the
   host's browser to each guest's (WebRTC); the site only introduces them (cloudflare/src/studio-room.mjs, api/studio.js). Recordings are made by the
   host's own browser and kept in its own storage (IndexedDB), never uploaded. No paid service. Notes: docs/notes/platform.md; tests: tests/studio.test.mjs. */
(function (root) {
  'use strict';
  const CATS = ['Lectures', 'Study notes', 'Backtesting', 'Trading sessions'], TYPES = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  // ---- pure helpers (tested in Node) ----
  const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), p = (n) => String(n).padStart(2, '0'); return (h ? h + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60); };
  const size = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
  const catOf = (v) => { const s = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (!s) return 'Lectures'; return CATS.find((c) => c.toLowerCase() === s.toLowerCase()) || s; };
  const pick = (list, cat, q) => { const w = String(q || '').trim().toLowerCase(); return list.filter((r) => (!cat || r.cat === cat) && (!w || (r.title + ' ' + r.cat + ' ' + (r.note || '') + ' ' + (r.marks || []).map((m) => m.t).join(' ')).toLowerCase().includes(w))).sort((a, b) => b.at - a.at); };
  const fileName = (r) => (r.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'recording') + '-' + new Date(r.at).toISOString().slice(0, 10) + (/mp4/.test(r.type) ? '.mp4' : '.webm');
  const session = (sdp) => { const m = /^o=\S+ (\d+)/m.exec(sdp || ''); return m ? m[1] : ''; };   // the id a connection keeps for its whole life
  const rate = (n) => Math.round(Math.min(8e6, 24e6 / Math.max(1, n)));   // each guest's share of the host's upload
  if (typeof module !== 'undefined' && module.exports) { module.exports = { CATS, clock, size, catOf, pick, fileName, session, rate }; return; }

  const $ = (id) => document.getElementById('st-' + id), show = (id, on) => { $(id).hidden = !on; }, esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const say = (t, bad) => { $('say').textContent = t || ''; $('say').classList.toggle('bad', !!bad); };
  const SLOW = 20000;   // a connection that is not up by now is probably blocked: a browser with no usable address never says "failed"
  const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }], bundlePolicy: 'max-bundle' };
  const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
  const micWhy = (e) => (e && e.name === 'NotAllowedError' ? 'The microphone is blocked for this site. Allow it in the browser, then try again.' : e && e.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone did not start.');

  // ---- the recordings on this device: `recs` (one a recording) and `parts` (two seconds each, so a crash loses seconds, not the class) ----
  const DB = new Promise((ok, no) => { const r = indexedDB.open('aureum-studio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('recs', { keyPath: 'id' }); r.result.createObjectStore('parts', { autoIncrement: true }).createIndex('rec', 'rec'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  DB.catch(() => {});
  const tx = async (stores, mode, f) => { const db = await DB; return new Promise((ok, no) => { const t = db.transaction(stores, mode); let out; t.oncomplete = () => ok(out && out.result); t.onerror = t.onabort = () => no(t.error); out = f(t); }); };
  const recs = () => tx(['recs'], 'readonly', (t) => t.objectStore('recs').getAll()), putRec = (r) => tx(['recs'], 'readwrite', (t) => t.objectStore('recs').put(r));
  const addPart = (r, blob) => tx(['recs', 'parts'], 'readwrite', (t) => { t.objectStore('parts').add({ rec: r.id, blob }); t.objectStore('recs').put(r); });
  const blobOf = async (r) => new Blob((await tx(['parts'], 'readonly', (t) => t.objectStore('parts').index('rec').getAll(r.id))).map((p) => p.blob), { type: r.type.split(';')[0] });
  const drop = (id) => tx(['recs', 'parts'], 'readwrite', (t) => { t.objectStore('recs').delete(id); const c = t.objectStore('parts').index('rec').openKeyCursor(IDBKeyRange.only(id)); c.onsuccess = () => { const k = c.result; if (k) { t.objectStore('parts').delete(k.primaryKey); k.continue(); } }; });

  // ---- the host's sound desk: everyone hears everyone but themselves; the recording hears all ----
  let A = null; const mix = { rec: null, src: new Map(), out: new Map() };   // src / out: 'mic', 'screen' or a guest's id
  const audio = () => { if (!A) { A = new AudioContext(); mix.rec = A.createMediaStreamDestination(); const hush = A.createConstantSource(); hush.offset.value = 0; hush.connect(mix.rec); hush.start();   // steady silence: with no sound at all the recorder waits for some and writes no picture
    A.onstatechange = () => { if (A.state === 'suspended') A.resume().catch(() => {}); }; }   // stopped by the browser: without this the rest of the class would be silent
    A.resume(); return A; };
  function plug(key, stream) { unplug(key); if (!stream.getAudioTracks().length) return; const n = audio().createMediaStreamSource(new MediaStream(stream.getAudioTracks())); mix.src.set(key, n); n.connect(mix.rec); for (const [k, d] of mix.out) if (k !== key) n.connect(d); }
  function unplug(key) { const n = mix.src.get(key); if (n) { n.disconnect(); mix.src.delete(key); } }
  function lineTo(key) { const d = audio().createMediaStreamDestination(); mix.out.set(key, d); for (const [k, n] of mix.src) if (k !== key) n.connect(d); return d.stream.getAudioTracks()[0]; }
  function cut(key) { const d = mix.out.get(key); if (d) for (const [k, n] of mix.src) if (k !== key) try { n.disconnect(d); } catch (e) {} mix.out.delete(key); unplug(key); }

  // ---- one socket that comes back by itself, a fresh ticket for each try ----
  const ENDED = { 4000: 'This session was opened in another tab.', 4001: 'This session is full.', 4003: 'The host removed you from this session.' };
  function link(code, on) {
    let ws = null, dead = false, tries = 0, timer = 0;
    const X = { code, send: (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }, stop: () => { dead = true; clearTimeout(timer); if (ws) ws.close(); } };
    const again = () => { if (dead) return; clearTimeout(timer); timer = setTimeout(go, Math.min(20000, 1000 * 2 ** tries++)); }, fail = (t) => { dead = true; on.fail(t); };
    async function go() {
      let j = null, st = 0; try { const r = await fetch('/api/studio', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(X.code ? { code: X.code } : {}) }); st = r.status; j = await r.json(); } catch (e) {} if (dead) return;
      if (!j || !j.ticket) { if (st && st !== 429 && st < 500) return fail((j && j.error) || 'The session could not be opened.'); if (st === 503 && !tries) return fail((j && j.error) || 'Live sessions are unavailable.'); on.down(); return again(); }
      X.code = j.code; ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/studio-ws?t=' + encodeURIComponent(j.ticket)); ws.onopen = () => { tries = 0; on.open(j); };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } on.msg(m); }; ws.onclose = (e) => { if (dead) return; if (ENDED[e.code]) return fail(ENDED[e.code]); on.down(); again(); };
    }
    go(); return X;
  }
  // connection messages one at a time, candidates kept until the other side's description is in
  function talker(pc, send) {
    let q = Promise.resolve(); const wait = []; pc.onicecandidate = (e) => { if (e.candidate) send(e.candidate.toJSON()); };
    return (s, after) => { q = q.then(async () => { if (s.type) { await pc.setRemoteDescription(s); for (const c of wait.splice(0)) await pc.addIceCandidate(c).catch(() => {}); if (after) await after(); } else if (pc.remoteDescription) await pc.addIceCandidate(s).catch(() => {}); else wait.push(s); }).catch(() => {}); };
  }

  const line = (m) => `<div><b>${esc(m.n)}${m.h ? ' (host)' : ''}</b> ${esc(m.v)}</div>`;
  function chat(m) { const el = $('said'), low = el.scrollHeight - el.scrollTop - el.clientHeight < 40; if (m.t === 'said') el.innerHTML = m.list.map(line).join(''); else { el.insertAdjacentHTML('beforeend', line(m)); while (el.children.length > 300) el.firstChild.remove(); } if (low || m.t === 'said') el.scrollTop = el.scrollHeight; }
  // a long class does not send the screen to sleep; the browser drops the hold when the tab is hidden, so it is taken again
  let wake = null; async function awake() { const want = !!(R || L); if (want && !wake && navigator.wakeLock && !document.hidden) { try { const w = wake = await navigator.wakeLock.request('screen'); w.onrelease = () => { if (wake === w) wake = null; }; } catch (e) {} } else if (!want && wake) { wake.release().catch(() => {}); wake = null; } }

  // ---- the host ----
  let screen = null, mic = null, R = null, L = null, liveState = ''; const G = new Map();   // guest id -> { n, hand, mic, pc, take, video, el, tries }
  const vTrack = () => (screen ? screen.getVideoTracks()[0] : null);
  const hint = () => { const t = vTrack(); if (t) t.contentHint = $('hint').value; for (const g of G.values()) tune(g); };
  function tune(g) { if (!g.video) return; const p = g.video.sender.getParameters(); if (!p.encodings || !p.encodings.length) return; p.encodings[0].maxBitrate = rate(G.size); p.degradationPreference = $('hint').value === 'motion' ? 'maintain-framerate' : 'maintain-resolution'; g.video.sender.setParameters(p).catch(() => {}); }
  async function share() {
    let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 60 } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) { say(e && e.name === 'NotAllowedError' ? 'No screen was shared.' : 'This browser could not share the screen.', true); return; }
    if (R) { s.getTracks().forEach((t) => t.stop()); say('Stop the recording first, then share something else.', true); return; }   // started while the picker was open: a swap would freeze its picture
    if (screen) screen.getTracks().forEach((t) => t.stop()); screen = s; const t = vTrack(); t.onended = () => { if (screen === s) unshare(); }; if (s.getAudioTracks().length) plug('screen', s); else unplug('screen');
    $('v').srcObject = new MediaStream([t]); hint(); for (const [id, g] of G) if (g.video) { g.video.sender.replaceTrack(t).then(() => tune(g), () => {}); aim(id); } say(''); draw();
  }
  function unshare() { if (R) stopRec(); if (screen) screen.getTracks().forEach((t) => t.stop()); screen = null; unplug('screen'); $('v').srcObject = null; for (const [id, g] of G) if (g.video) { g.video.sender.replaceTrack(null).catch(() => {}); aim(id); } say('Screen sharing has stopped.'); draw(); }
  // the guest's browser must be told that no picture comes, or it keeps the last one on the screen as if it were live
  function aim(id) { const g = G.get(id), way = vTrack() ? 'sendonly' : 'inactive'; if (g && g.pc && g.video.direction !== way) { g.video.direction = way; offer(id, false); } }
  let asking = false;   // one microphone at a time: a second click while the browser asks would open one that nothing turns off
  async function hostMic() {
    if (asking) return;
    if (mic) { mic.getTracks().forEach((t) => t.stop()); mic = null; unplug('mic'); draw(); return; }
    asking = true; try { mic = await navigator.mediaDevices.getUserMedia(MIC); const me = mic; me.getAudioTracks()[0].onended = () => { if (mic === me) { mic = null; unplug('mic'); say('The microphone was disconnected.', true); draw(); } }; plug('mic', mic); say(''); } catch (e) { mic = null; say(micWhy(e), true); } asking = false; draw();
  }
  function connect(id) {
    const g = G.get(id); if (!g) return; hang(g, id); g.at = Date.now(); const pc = g.pc = new RTCPeerConnection(ICE); g.take = talker(pc, (s) => L && L.send({ t: 'sig', to: id, s }));
    const v = g.video = pc.addTransceiver('video', { direction: 'sendonly' }), caps = RTCRtpReceiver.getCapabilities && RTCRtpReceiver.getCapabilities('video');
    if (caps && v.setCodecPreferences) { const vp9 = caps.codecs.filter((c) => /vp9/i.test(c.mimeType)); if (vp9.length) try { v.setCodecPreferences([...vp9, ...caps.codecs.filter((c) => !/vp9/i.test(c.mimeType))]); } catch (e) {} }   // sharper text for the same upload
    if (vTrack()) v.sender.replaceTrack(vTrack()); pc.addTransceiver(lineTo(id), { direction: 'sendrecv' });
    pc.ontrack = (e) => { if (e.track.kind !== 'audio') return; const s = new MediaStream([e.track]); g.el = g.el || new Audio(); g.el.srcObject = s; g.el.play().catch(() => {}); plug(id, s); };
    pc.onconnectionstatechange = () => { if (g.pc !== pc) return; if (pc.connectionState === 'connected') { g.tries = 0; g.at = 0; tune(g); } if (pc.connectionState === 'disconnected' && !g.at) g.at = Date.now(); if (pc.connectionState === 'failed') { g.tries++; if (g.tries === 1) offer(id, true); else if (g.tries < 4) connect(id); } draw(); };
    offer(id, false);
  }
  setInterval(() => { for (const [id, g] of G) if (g.at && Date.now() - g.at > SLOW && g.tries < 4) { g.tries++; if (g.tries < 4) connect(id); draw(); } }, 1000);
  async function offer(id, again) { const g = G.get(id), pc = g && g.pc; if (!pc) return; if (!again && pc.signalingState !== 'stable') { g.redo = true; return; } g.redo = false; try { await pc.setLocalDescription(await pc.createOffer({ iceRestart: again })); if (g.pc === pc && L) L.send({ t: 'sig', to: id, s: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch (e) {} }
  function hang(g, id) { if (g.pc) { g.pc.onconnectionstatechange = null; g.pc.close(); g.pc = null; } if (g.el) { g.el.srcObject = null; } cut(id); }
  function gone(id) { const g = G.get(id); if (!g) return; hang(g, id); G.delete(id); G.forEach(tune); }
  function meet(c) { const old = G.get(c.id); if (old) hang(old, c.id); G.set(c.id, { n: c.n, hand: c.hand, mic: c.mic, tries: 0 }); connect(c.id); G.forEach(tune); }
  function goLive() {
    let code = null; try { code = sessionStorage.getItem('studio-code'); } catch (e) {} audio(); liveState = 'Opening…';
    L = link(code, { open: (j) => { liveState = 'Live'; say('You are live. Send the link to your guests.'); try { sessionStorage.setItem('studio-code', j.code); } catch (e) {} $('url').value = location.origin + '/studio?room=' + j.code; }, down: () => { liveState = 'Reconnecting…'; say('The session cannot be reached. Trying again…', true); draw(); }, fail: (t) => { endLive(); say(t, true); },
      msg: (m) => {
        if (m.t === 'on') { const now = new Set(m.guests.map((c) => c.id)); for (const id of [...G.keys()]) if (!now.has(id)) gone(id); for (const c of m.guests) { const g = G.get(c.id); if (g && g.pc && g.pc.connectionState === 'connected') { Object.assign(g, { hand: c.hand, mic: c.mic }); if (g.pc.signalingState !== 'stable') offer(c.id, true); } else meet(c); } L.send({ t: 'title', v: $('title').value }); L.send({ t: 'rec', on: !!R }); }
        else if (m.t === 'guest') { meet(m); say(m.n + ' joined.'); } else if (m.t === 'gone') { const g = G.get(m.id); if (g) say(g.n + ' left.'); gone(m.id); } else if (m.t === 'state') { const g = G.get(m.id); if (g) { if (m.hand && !g.hand) say(m.n + ' raised a hand.'); g.hand = m.hand; g.mic = m.mic; } }
        else if (m.t === 'say' || m.t === 'said') { chat(m); return; } else if (m.t === 'sig') { const g = G.get(m.from); if (g && g.take && m.s.type !== 'offer') g.take(m.s, () => { if (g.redo) offer(m.from, false); }); } draw();
      } }); draw();
  }
  function endLive() { if (L) { L.send({ t: 'bye' }); L.stop(); } L = null; liveState = ''; for (const id of [...G.keys()]) gone(id); try { sessionStorage.removeItem('studio-code'); } catch (e) {} $('said').innerHTML = ''; draw(); }

  // ---- recording ----
  const SHORT = 'That recording was too short to keep.';
  async function startRec() {
    const t = vTrack(), type = TYPES.find((x) => root.MediaRecorder && MediaRecorder.isTypeSupported(x)); if (!t || R) return; if (!type) { say('This browser cannot record.', true); return; } audio();
    const at = Date.now(), rec = { id: at.toString(36) + Math.random().toString(36).slice(2, 6), title: $('title').value.trim() || 'Session ' + new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), cat: catOf($('cat').value), at, ms: 0, size: 0, type, marks: [], done: false };
    const r = R = { rec, q: Promise.resolve(), t0: performance.now(), bad: false }; let m;
    try { await putRec(rec); if (R !== r) throw 0; m = r.m = new MediaRecorder(new MediaStream([t, mix.rec.stream.getAudioTracks()[0]]), { mimeType: type, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128e3 }); } catch (e) { drop(rec.id).catch(() => {}); if (R === r) { R = null; say('The recording could not start.', true); draw(); } else say(SHORT); return; }   // stopped before it began: nothing may go on recording unseen
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (navigator.locks) navigator.locks.request('studio-' + rec.id, () => new Promise((ok) => { r.free = ok; }));   // tells another tab this one is still recording
    m.ondataavailable = (e) => { if (!e.data.size || r.bad) return; rec.size += e.data.size; rec.ms = performance.now() - r.t0; const snap = { ...rec, marks: rec.marks.slice() }; r.q = r.q.then(() => addPart(snap, e.data)).then(() => { r.kept = snap; }).catch(() => { if (r.bad) return; r.bad = true; say('This device is out of space. The recording stopped; what was saved is kept.', true); stopRec(); }); };
    m.onstop = () => { const self = R === r; if (self) stopRec();   // the browser's recorder gave up by itself
      r.q = r.q.then(() => (r.kept ? putRec({ ...rec, size: r.kept.size, ms: r.bad ? r.kept.ms : rec.ms, done: true }) : drop(rec.id))).catch(() => {}).then(() => { if (r.free) r.free(); if (r.bad) { if (!r.kept) say('This device is out of space. Nothing was recorded.', true); } else say(!r.kept ? SHORT : self ? 'The browser stopped the recording. What was recorded is saved to ' + rec.cat + '.' : 'Saved to ' + rec.cat + '.', self); library(); }); };
    m.start(2000); if (L) L.send({ t: 'rec', on: true }); say(''); draw();
  }
  function stopRec() { if (!R) return; const r = R; R = null; r.rec.ms = performance.now() - r.t0; if (r.m && r.m.state !== 'inactive') r.m.stop(); if (L) L.send({ t: 'rec', on: false }); draw(); }
  function mark() { if (!R) return; const s = (performance.now() - R.t0) / 1000; R.rec.marks.push({ s, t: 'Moment ' + (R.rec.marks.length + 1) }); say('Marked at ' + clock(s * 1000) + '.'); }

  // ---- the host's page ----
  let owner = false;
  function draw() {
    if (guest) return; const on = !!screen; show('v', on); show('empty', !on); show('change', on); $('change').disabled = !!R; $('change').title = R ? 'Stop the recording first' : ''; $('rec').disabled = !on; $('rec').textContent = R ? 'Stop recording' : 'Start recording'; $('rec').classList.toggle('stop', !!R); show('mark', !!R);
    $('mic').textContent = mic ? 'Turn microphone off' : 'Turn microphone on'; $('mic').setAttribute('aria-pressed', !!mic); show('live', owner); show('chat', !!L); awake(); $('go').textContent = L ? 'End session' : 'Go live'; $('go').classList.toggle('stop', !!L); $('go').classList.toggle('p', !L); show('on', !!L && !!$('url').value); $('on').style.display = L && $('url').value ? 'grid' : 'none';
    $('n').textContent = liveState !== 'Live' ? liveState : G.size ? G.size + ' of 6 guests here' : 'Nobody has joined yet. Send the link to a member.';
    $('who').innerHTML = [...G].map(([id, g]) => `<li><span>${esc(g.n)}<small>${esc([g.pc && g.pc.connectionState === 'connected' ? 'Watching' : g.tries >= 4 ? 'Cannot connect from their network' : g.tries ? 'Cannot connect yet, trying again' : 'Connecting…', g.mic ? 'microphone on' : '', g.hand ? 'hand raised' : ''].filter(Boolean).join(', '))}</small></span>${g.hand ? `<button type="button" class="b" data-low="${id}">Lower hand</button>` : ''}<button type="button" class="b" data-out="${id}" aria-label="Remove ${esc(g.n)}">Remove</button></li>`).join('');
    $('info').textContent = owner ? 'Up to 6 signed-in members. Guests see when you record. Video goes straight between browsers, so you and your guests can see each other\'s internet address.' : 'Only the desk\'s owner can go live. You can record your own screen here.'; tags();
  }
  function tags() { const t = []; if (guest) { if (guest.live && guest.rec) t.push('<span class="rec">This session is being recorded</span>'); if (guest.stat) t.push(`<span>${esc(guest.stat)}</span>`); } else { if (L && liveState === 'Live') t.push('<span>Live</span>'); if (R) t.push(`<span class="rec">Recording ${clock(performance.now() - R.t0)}</span>`); } const h = t.join(''); if ($('tags').innerHTML !== h) $('tags').innerHTML = h; }

  // ---- the library ----
  let LIST = [], cat = '', open = null, url = null;
  async function library() {
    try { LIST = await recs(); } catch (e) { $('note').textContent = 'Recordings cannot be kept in this browser window (private browsing?).'; return; }
    const held = navigator.locks ? new Set((await navigator.locks.query()).held.map((l) => l.name)) : null;
    for (const r of LIST) if (!r.done && !(R && R.rec.id === r.id) && held && !held.has('studio-' + r.id)) { if (r.size) { r.done = true; r.cutoff = true; await putRec(r).catch(() => {}); } else await drop(r.id).catch(() => {}); }   // a closed tab or a crash: keep what was saved
    LIST = LIST.filter((r) => r.done); if (cat && !LIST.some((r) => r.cat === cat)) cat = ''; list(); let s = 'Recordings are kept in this browser on this device only. Download the ones that matter: clearing the browser\'s data deletes them.';
    if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate().catch(() => null); if (e && e.quota) s += ' About ' + size(e.quota - e.usage) + ' free.'; } $('note').textContent = s;
  }
  function list() {
    const cats = [...new Set([...CATS, ...LIST.map((r) => r.cat)])]; $('cats').innerHTML = cats.map((c) => `<option value="${esc(c)}">`).join(''); const n = (c) => LIST.filter((r) => !c || r.cat === c).length;
    $('chips').innerHTML = ['', ...cats].map((c) => `<button type="button" class="b" data-c="${esc(c)}" aria-pressed="${c === cat}">${esc(c || 'All')} ${n(c)}</button>`).join('');
    const rows = pick(LIST, cat, $('q').value); $('list').innerHTML = rows.map((r) => `<li><button type="button" data-id="${esc(r.id)}"><b>${esc(r.title)}</b><span>${esc(r.cat)}</span><span>${new Date(r.at).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span><span>${clock(r.ms)}</span><span>${size(r.size)}</span></button></li>`).join('') || `<li class="st-note">${LIST.length ? 'Nothing matches.' : 'No recordings yet. Share your screen, then start recording.'}</li>`;
  }
  async function play(id) {
    const r = open = LIST.find((x) => x.id === id); if (!r) return; const v = $('play'); let b; try { b = await blobOf(r); } catch (e) { say('This recording could not be opened.', true); return; } if (open !== r) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
    // a browser's own recording carries no length; reading to its end once gives the player its seek bar
    v.onloadedmetadata = () => { v.onloadedmetadata = null; if (v.duration === Infinity) { v.ontimeupdate = () => { v.ontimeupdate = null; v.currentTime = 0; }; v.currentTime = 1e10; } }; v.src = url;
    $('dlg-h').textContent = r.title; $('e-title').value = r.title; $('e-cat').value = r.cat; $('e-note').value = r.note || ''; $('del').textContent = 'Delete'; delete $('del').dataset.sure; $('marks').innerHTML = (r.marks || []).map((m, i) => `<div><button type="button" class="b" data-s="${+m.s}" aria-label="Go to ${clock(m.s * 1000)}">${clock(m.s * 1000)}</button><input data-i="${i}" maxlength="60" value="${esc(m.t)}" aria-label="Name of the moment at ${clock(m.s * 1000)}"></div>`).join('') + (r.cutoff ? '<p class="st-note">This recording ended early because the page was closed.</p>' : ''); $('dlg').showModal();
  }

  // ---- a guest ----
  let guest = null;
  function watch(code) {
    guest = { code, live: false, rec: false, n: 0, hand: false, mic: null, pc: null, stat: '' }; document.querySelector('main.st').classList.add('guest'); $('h').textContent = 'Live session'; $('lead').textContent = 'You see the host\'s screen and hear everyone. Your microphone is off until you turn it on.'; show('side', false); show('lib', false); show('bar-h', false); show('share', false); show('join', true); $('empty-t').textContent = 'You are invited to a live session.'; tags();
  }
  function join() {
    const S = guest, state = () => L && L.send({ t: 'me', hand: S.hand, mic: !!S.mic }); show('join', false); show('bar-g', true); show('chat', true); $('v').muted = false; const loud = () => $('v').play().then(() => show('loud', false), (e) => { if (e && e.name === 'NotAllowedError') show('loud', true); }); $('loud').onclick = loud;
    const face = () => { const st = S.pc && S.pc.connectionState, pic = st === 'connected' && S.pic; show('v', !!pic); show('empty', !pic); if (!pic) $('empty-t').textContent = !S.live ? S.ended ? 'The session has ended.' : 'The host is not here yet. This starts by itself.' : st === 'connected' ? 'Waiting for the host to share a screen.' : S.away ? 'The host has left or lost the connection. The session comes back by itself when they return.' : S.at && Date.now() - S.at > SLOW ? 'Your network blocks a direct connection to the host. Try another network, such as a phone hotspot.' : 'Connecting…';
      $('h').textContent = S.title || 'Live session'; $('gmic').textContent = S.mic ? 'Turn microphone off' : 'Turn microphone on'; $('gmic').setAttribute('aria-pressed', !!S.mic); $('hand').textContent = S.hand ? 'Lower hand' : 'Raise hand'; $('hand').setAttribute('aria-pressed', S.hand); tags(); };
    const shut = () => { if (S.pc) { S.pc.onconnectionstatechange = null; S.pc.close(); S.pc = null; } S.pic = false; S.stat = ''; $('v').srcObject = null; };
    function take(s) {
      if (s.type === 'offer' && (!S.pc || session(s.sdp) !== S.sid)) {   // a new connection, not a repair of this one
        shut(); S.at = S.at || Date.now(); S.sid = session(s.sdp); const pc = S.pc = new RTCPeerConnection(ICE), all = new MediaStream(); $('v').srcObject = all; S.take = talker(pc, (c) => L.send({ t: 'sig', s: c }));
        pc.ontrack = (e) => { all.addTrack(e.track); if (e.track.kind === 'video') { const f = () => { S.pic = !e.track.muted; face(); }; e.track.onmute = e.track.onunmute = f; f(); } loud(); };
        pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') S.at = 0; else S.at = S.at || Date.now(); face(); };
      }
      if (!S.take) return; const pc = S.pc;
      S.take(s, s.type === 'offer' ? async () => { const a = pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio'); if (a) { a.direction = 'sendrecv'; S.line = a.sender; if (S.mic) await a.sender.replaceTrack(S.mic.getAudioTracks()[0]); } await pc.setLocalDescription(await pc.createAnswer()); L.send({ t: 'sig', s: { type: 'answer', sdp: pc.localDescription.sdp } }); } : null);
    }
    L = link(S.code, { open: (j) => { if (j.host) { L.stop(); try { sessionStorage.setItem('studio-code', j.code); } catch (e) {} location.replace('/studio'); return; } say(''); state(); }, down: () => say('Reconnecting…'), fail: (t) => { shut(); quiet(); L = null; awake(); show('chat', false); show('bar-g', false); show('v', false); show('empty', true); $('empty-t').textContent = t; say(''); S.live = false; tags(); },
      msg: (m) => { if (m.t === 'hello') { S.live = m.live; S.rec = m.rec; S.title = m.title; S.ended = false; S.away = false; if (S.at) S.at = Date.now(); } else if (m.t === 'over') { if (m.end) { S.live = false; S.ended = true; S.rec = false; S.at = 0; shut(); } else S.away = true; } else if (m.t === 'rec') { if (m.on && !S.rec) say(S.mic ? 'The host is recording. Your microphone is on and will be heard in the recording.' : 'The host is recording this session.'); else if (!m.on && S.rec) say('The recording has stopped.'); S.rec = m.on; } else if (m.t === 'title') S.title = m.v; else if (m.t === 'low') { S.hand = false; state(); } else if (m.t === 'say' || m.t === 'said') { chat(m); return; } else if (m.t === 'sig') take(m.s); face(); } });
    const quiet = () => { if (S.mic) S.mic.getTracks().forEach((t) => t.stop()); S.mic = null; if (S.line) S.line.replaceTrack(null).catch(() => {}); };
    $('gmic').onclick = async () => { if (asking) return; if (S.mic) quiet(); else { asking = true; try { S.mic = await navigator.mediaDevices.getUserMedia(MIC); if (!L) { asking = false; quiet(); return; } const me = S.mic; me.getAudioTracks()[0].onended = () => { if (S.mic === me) { quiet(); say('Your microphone was disconnected.', true); state(); face(); } }; if (S.line) await S.line.replaceTrack(S.mic.getAudioTracks()[0]); say(S.rec ? 'Your microphone is on. This session is being recorded.' : ''); } catch (e) { S.mic = null; say(micWhy(e), true); } asking = false; } state(); face(); };
    $('hand').onclick = () => { S.hand = !S.hand; state(); face(); }; $('full').onclick = () => { const s = $('stage'), v = $('v'); if (document.fullscreenElement) document.exitFullscreen(); else if (s.requestFullscreen) s.requestFullscreen(); else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); };
    awake(); $('leave').onclick = () => { if (L) L.stop(); shut(); quiet(); location.href = '/studio'; };
    setInterval(async () => { if (S.at && L) face(); if (!S.pc || S.pc.connectionState !== 'connected') { S.stat = ''; return; } let v = null, c = null; (await S.pc.getStats()).forEach((x) => { if (x.type === 'inbound-rtp' && x.kind === 'video') v = x; if (x.type === 'candidate-pair' && x.nominated && x.currentRoundTripTime != null) c = x; }); S.stat = v && v.frameWidth ? `${v.frameWidth} × ${v.frameHeight}${c ? `, ${Math.round(c.currentRoundTripTime * 1000)} ms round trip` : ''}` : ''; tags(); }, 2000); face();
  }

  // ---- start ----
  $('share').onclick = $('change').onclick = share; $('mic').onclick = hostMic; $('rec').onclick = () => (R ? stopRec() : startRec()); $('mark').onclick = mark; $('hint').onchange = hint; $('join').onclick = join; $('go').onclick = () => (L ? endLive() : goLive());
  $('title').onchange = () => { if (L) L.send({ t: 'title', v: $('title').value }); }; $('copy').onclick = () => navigator.clipboard.writeText($('url').value).then(() => say('The invite link is copied.'), () => { $('url').select(); say('Copy the selected link.'); });
  $('who').onclick = (e) => { const o = e.target.closest('[data-out]'), l = e.target.closest('[data-low]'); if (o) L.send({ t: 'out', id: +o.dataset.out }); if (l) { const g = G.get(+l.dataset.low); if (g) g.hand = false; L.send({ t: 'low', id: +l.dataset.low }); draw(); } };
  $('q').oninput = list; $('chips').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { cat = b.dataset.c; list(); const n = [...$('chips').children].find((x) => x.dataset.c === cat); if (n) n.focus(); } }; $('list').onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) play(b.dataset.id); };
  $('marks').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { $('play').currentTime = +b.dataset.s; $('play').play().catch(() => {}); } }; $('x').onclick = () => $('dlg').close(); $('dlg').onclose = () => { $('play').pause(); $('play').removeAttribute('src'); $('play').load(); if (url) URL.revokeObjectURL(url); url = null; open = null; };
  $('save').onclick = async () => { if (!open) return; open.title = $('e-title').value.trim() || open.title; open.cat = catOf($('e-cat').value); open.note = $('e-note').value.trim(); $('marks').querySelectorAll('input').forEach((x) => { const m = open.marks[+x.dataset.i]; if (m) m.t = x.value.trim() || m.t; }); try { await putRec(open); $('dlg').close(); library(); } catch (e) { say('The change was not saved.', true); } }; $('dl').onclick = () => { const a = document.createElement('a'); a.href = url; a.download = fileName(open); a.click(); };
  $('del').onclick = async () => { const b = $('del'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Delete for good'; return; } const id = open.id; $('dlg').close(); await drop(id).catch(() => say('The recording was not deleted.', true)); library(); };
  $('form').onsubmit = (e) => { e.preventDefault(); const v = $('msg').value.trim(); if (v && L) { L.send({ t: 'say', v }); $('msg').value = ''; } }; document.addEventListener('visibilitychange', awake);
  addEventListener('beforeunload', (e) => { if (R || (L && !guest)) { e.preventDefault(); e.returnValue = ''; } }); setInterval(tags, 500);
  const code = new URLSearchParams(location.search).get('room'); if (code) watch(code); else { draw(); library(); if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) { $('share').disabled = true; $('empty-t').textContent = 'This device cannot share its screen. Use a computer to go live or record.'; } }
  (root.MX_ME || Promise.resolve(null)).then((me) => { owner = !!me && me.u === 'owner'; if (code && !me) { show('join', false); show('in', true); $('empty-t').textContent = 'You are invited to a live session. Sign in, then open the invite link again.'; } else draw(); });
})(typeof window !== 'undefined' ? window : globalThis);
