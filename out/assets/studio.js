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
  const pick = (list, cat, q) => { const w = String(q || '').trim().toLowerCase(); return list.filter((r) => (!cat || r.cat === cat) && (!w || (r.title + ' ' + r.cat + ' ' + (r.note || '') + ' ' + (r.marks || []).map((m) => m.t).join(' ') + ' ' + (r.chat || []).map((m) => m.v).join(' ')).toLowerCase().includes(w))).sort((a, b) => b.at - a.at); };
  const fileName = (r) => (r.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'recording') + '-' + new Date(r.at).toISOString().slice(0, 10) + (/mp4/.test(r.type) ? '.mp4' : '.webm');
  const session = (sdp) => { const m = /^o=\S+ (\d+)/m.exec(sdp || ''); return m ? m[1] : ''; };   // the id a connection keeps for its whole life
  const rate = (n) => Math.round(Math.min(8e6, 24e6 / Math.max(1, n)));   // each guest's share of the host's upload
  // the answers of a question, commas between them; a comma inside a number ("Above 4,000, Below 4,000") does not split it, unless that leaves fewer than two
  const answers = (t) => { const cut = (x) => x.split(',').map((v) => v.replace(/\u0001/g, ',').trim()).filter(Boolean), v = String(t || ''), a = cut(v.replace(/(\d),(?=\d{3}(?!\d))/g, '$1\u0001')); return a.length > 1 ? a : cut(v); };   // no lookbehind: an older iPhone could not read this file at all
  if (typeof module !== 'undefined' && module.exports) { module.exports = { CATS, clock, size, catOf, pick, fileName, session, rate, answers }; return; }

  const $ = (id) => document.getElementById('st-' + id), show = (id, on) => { $(id).hidden = !on; }, esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const say = (t, bad, at) => { if (pip && !at) { M('say').textContent = t || ''; M('say').classList.toggle('bad', !!bad); } const el = $($('dlg').open ? 'dlg-say' : at || 'say'); el.textContent = t || ''; el.classList.toggle('bad', !!bad); };   // `at`: another message line; an open recording has its own, the page behind it cannot be read
  const name = (id, t, full) => { const b = $(id); if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-label', full); b.title = full; };   // short under its icon, whole for a screen reader and the pointer
  const tell = (t) => { $('sr').textContent = t; };   // for a screen reader only: what the picture area shows
  const SLOW = 20000;   // a connection that is not up by now is probably blocked: a browser with no usable address never says "failed"
  const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }], bundlePolicy: 'max-bundle' };
  const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
  // the microphone chosen in the settings; one that is no longer plugged in gives way to the computer's own choice
  let dev = ''; try { dev = localStorage.getItem('studio-mic') || ''; } catch (e) {}
  const getMic = async () => { if (dev) try { return await navigator.mediaDevices.getUserMedia({ audio: { ...MIC.audio, deviceId: { exact: dev } } }); } catch (e) { if (!e || (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError')) throw e; } return navigator.mediaDevices.getUserMedia(MIC); };
  // the list has names only once a microphone was allowed, so it shows from then on, and only where there is a choice
  async function mics(m) {
    let l = []; try { l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.label && d.deviceId !== 'communications'); } catch (e) {}
    const el = $('dev'), t = m && m.getAudioTracks()[0], now = (t && t.getSettings().deviceId) || dev || (l[0] && l[0].deviceId); show('dev-l', l.length > 1); if (guest) show('snd', l.length > 1); const h = l.map((d) => `<option value="${esc(d.deviceId)}">${esc(d.label)}</option>`).join(''); if (el.innerHTML !== h) el.innerHTML = h; if (l.some((d) => d.deviceId === now)) el.value = now;
  }
  // how loud: the highest point of the last 0.17 s; null while the sound engine sleeps
  function ear(c, node) { const z = c.createAnalyser(), d = new Float32Array(z.fftSize = 8192); node.connect(z); return () => { if (c.state !== 'running') return null; z.getFloatTimeDomainData(d); let m = 0; for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > m) m = x; } return m; }; }
  const micWhy = (e) => (e && e.name === 'NotAllowedError' ? 'The microphone is blocked for this site. Allow it in the browser, then try again.' : e && e.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone did not start.');

  // Background noise is taken out on the speaker's own computer (assets/studio-voice.js) before anyone hears it. Its own sound engine, because it works at 48 kHz only.
  // If it cannot start, the microphone goes out as it is, with the browser's own noise removal. The result sits on the microphone's stream as `voice`.
  async function clean(m) {
    let c; try {
      c = new AudioContext({ sampleRate: 48000 }); const src = c.createMediaStreamSource(m), d = c.createMediaStreamDestination(), g = c.createGain(); g.connect(d); let late;
      await Promise.race([c.audioWorklet.addModule('/assets/studio-voice.js'), new Promise((ok, no) => { late = setTimeout(no, 6000); })]); clearTimeout(late); c.resume();
      const n = new AudioWorkletNode(c, 'studio-voice', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' }); n.connect(g);
      const use = (on) => { src.disconnect(); src.connect(on && !n.bad ? n : g); }; n.onprocessorerror = () => { n.bad = true; use(false); }; use($('noise').checked);
      m.voice = { stream: d.stream, use, stop: () => { n.port.postMessage('end'); c.close().catch(() => {}); } }; m.raw = ear(c, c.createMediaStreamSource(m)); m.loud = ear(c, g);
    } catch (e) { if (c) c.close().catch(() => {}); try { const k = m.meter = new AudioContext(); k.resume(); m.raw = m.loud = ear(k, k.createMediaStreamSource(m)); } catch (err) {} }
    return m;
  }
  const out = (m) => (m.voice ? m.voice.stream : m), off = (m) => { m.getTracks().forEach((t) => t.stop()); if (m.voice) m.voice.stop(); if (m.meter) m.meter.close().catch(() => {}); };

  // ---- the recordings on this device: `recs` (one a recording) and `parts` (two seconds each, so a crash loses seconds, not the class) ----
  const DB = new Promise((ok, no) => { const r = indexedDB.open('aureum-studio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('recs', { keyPath: 'id' }); r.result.createObjectStore('parts', { autoIncrement: true }).createIndex('rec', 'rec'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  DB.catch(() => {});
  const tx = async (stores, mode, f) => { const db = await DB; return new Promise((ok, no) => { const t = db.transaction(stores, mode); let out; t.oncomplete = () => ok(out && out.result); t.onerror = t.onabort = () => no(t.error); out = f(t); }); };
  const recs = () => tx(['recs'], 'readonly', (t) => t.objectStore('recs').getAll()), putRec = (r) => tx(['recs'], 'readwrite', (t) => t.objectStore('recs').put(r));
  const addPart = (r, blob) => tx(['recs', 'parts'], 'readwrite', (t) => { t.objectStore('parts').add({ rec: r.id, blob }); t.objectStore('recs').put(r); });
  const rawOf = async (r) => new Blob((await tx(['parts'], 'readonly', (t) => t.objectStore('parts').index('rec').getAll(r.id))).map((p) => p.blob), { type: r.type.split(';')[0] });
  const blobOf = async (r) => { const b = await rawOf(r); if (r.trim) { const c = await StudioFile.cut(b, r.x, r.trim.a, r.trim.b); if (c) return c.blob; } return root.StudioFile ? StudioFile.whole(b, r.x) : b; };   // with its length and an index, so any player can show the time and jump
  const drop = (id) => tx(['recs', 'parts'], 'readwrite', (t) => { t.objectStore('recs').delete(id); const c = t.objectStore('parts').index('rec').openKeyCursor(IDBKeyRange.only(id)); c.onsuccess = () => { const k = c.result; if (k) { t.objectStore('parts').delete(k.primaryKey); k.continue(); } }; });

  // ---- the host's sound desk: everyone hears everyone but themselves; the recording hears all ----
  let A = null; const mix = { rec: null, src: new Map(), out: new Map(), ear: new Map() };   // src / out / ear: 'mic', 'screen' or a guest's id
  const audio = () => { if (!A) { A = new AudioContext(); mix.rec = A.createMediaStreamDestination(); const hush = A.createConstantSource(); hush.offset.value = 0; hush.connect(mix.rec); hush.start();   // steady silence: with no sound at all the recorder waits for some and writes no picture
    A.onstatechange = () => { if (A.state === 'suspended') A.resume().catch(() => {}); }; }   // stopped by the browser: without this the rest of the class would be silent
    A.resume(); return A; };
  function plug(key, stream) { unplug(key); if (!stream.getAudioTracks().length) return; const n = audio().createMediaStreamSource(new MediaStream(stream.getAudioTracks())); mix.src.set(key, n); mix.ear.set(key, ear(A, n)); n.connect(mix.rec); for (const [k, d] of mix.out) if (k !== key) n.connect(d); }
  function unplug(key) { const n = mix.src.get(key); if (n) { n.disconnect(); mix.src.delete(key); mix.ear.delete(key); } }
  function lineTo(key) { const d = audio().createMediaStreamDestination(); mix.out.set(key, d); for (const [k, n] of mix.src) if (k !== key) n.connect(d); return d.stream.getAudioTracks()[0]; }
  function cut(key) { const d = mix.out.get(key); if (d) for (const [k, n] of mix.src) if (k !== key) try { n.disconnect(d); } catch (e) {} mix.out.delete(key); unplug(key); }

  // ---- one socket that comes back by itself, a fresh ticket for each try ----
  const ENDED = { 4000: 'This session was opened in another tab.', 4001: 'This session is full: six guests are already in it. Try again when someone has left.', 4003: 'The host removed you from this session.' };
  function link(code, on) {
    let ws = null, dead = false, tries = 0, timer = 0;
    const X = { code, send: (m) => { const up = !!ws && ws.readyState === 1; if (up) ws.send(JSON.stringify(m)); return up; }, stop: () => { dead = true; clearTimeout(timer); if (ws) ws.close(); } };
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
    return (s, after) => { q = q.then(async () => { if (s.type) { await pc.setRemoteDescription(s); for (const c of wait.splice(0)) await pc.addIceCandidate(c).catch(() => {}); if (after) await after(); } else if (pc.remoteDescription) await pc.addIceCandidate(s).catch(() => {}); else if (wait.length < 100) wait.push(s); }).catch(() => {}); };
  }

  const line = (m) => `<div><b>${esc(m.n)}${m.h ? ' (host)' : ''}</b> ${esc(m.v)}</div>`;
  // messages the reader has not seen (the chat is off the screen, scrolled back, or behind full screen): a button by the controls and a count in the tab's name
  let unread = 0; const NAME = document.title;
  const inView = () => { const el = $('said'), r = el.getBoundingClientRect(); return !document.hidden && !document.fullscreenElement && r.height > 0 && r.bottom > 60 && r.bottom <= Math.min(innerHeight, $('col').getBoundingClientRect().bottom) + 8 && el.scrollHeight - el.scrollTop - el.clientHeight < 40; };
  function news(add) { if (pip || inView() || !L) unread = 0; else if (add) { unread++; moved(); } const t = unread + (unread === 1 ? ' new message' : ' new messages'); if ($('new').textContent !== t) $('new').textContent = t; const at = document.activeElement; show('new', !!unread); if (at === $('new')) hand(at, 'said'); const n = (unread ? '(' + unread + ') ' : '') + NAME; if (document.title !== n) document.title = n; }
  const full = () => { const s = $('pane'), v = $('v'); if (document.fullscreenElement) document.exitFullscreen(); else if (s.requestFullscreen) s.requestFullscreen(); else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); };
  // full screen: the buttons show while something moves
  let rest = 0; function moved() { $('pane').classList.remove('still'); clearTimeout(rest); rest = setTimeout(() => $('pane').classList.add('still'), 3000); }
  // a button that has just gone (hidden, or switched off) hands the keyboard to the next sensible place
  const hand = (from, to) => { if (from && from !== document.body && (from.disabled || !from.getClientRects().length)) $(to).focus({ preventScroll: true }); };
  function chat(m) { if (sum && m.t === 'say' && !m.h && m.v.includes('?') && sum.asked.length < 100) sum.asked.push({ n: m.n, v: m.v }); const el = $('said'), low = el.scrollHeight - el.scrollTop - el.clientHeight < 40; if (m.t === 'said') el.innerHTML = m.list.map(line).join(''); else { el.insertAdjacentHTML('beforeend', line(m)); while (el.children.length > 300) el.firstChild.remove(); } if (low || m.t === 'said') el.scrollTop = el.scrollHeight; if (pip) { const s = M('said'), end = s.scrollHeight - s.scrollTop - s.clientHeight < 40; s.innerHTML = el.innerHTML; if (end) s.scrollTop = s.scrollHeight; } if (m.t === 'say' && R && !R.hold && R.rec.chat.length < 2000) R.rec.chat.push({ s: ran(R) / 1000, n: m.n, v: m.v, h: m.h }); news(m.t === 'say'); }
  // a question to the class: guests choose, the host sees the counts as they come, the guests when it is closed
  let sum = null;   // what the class was, for the host (bank(), report())
  let Q = null, hid = ''; const seen = (m) => m.q + '|' + (m.right == null ? '' : m.right);   // hid: the result the reader put away; it comes back once when the right answer is given
  // "call the trade": ask, let them choose, close, let the chart move on, then say which answer was right
  function askThem(q, a) { if (!L || !L.send({ t: 'ask', q, a })) { say('The site cannot be reached. Send the question again once you are live.', true); return false; } hid = ''; keepCall(q, a); say('The question is sent.'); return true; }
  // kept with the recording, with the moment the answer was given: whoever watches it can answer first (practice, below)
  function keepCall(q, a) { if (!R) return; R.call = null; if (R.hold) return; const s = ran(R) / 1000; R.rec.marks.push({ s, t: q.slice(0, 60) }); R.rec.calls.push(R.call = { s, q, a }); }
  const closeIt = () => { if (L && !L.send({ t: 'asked' })) say('The site cannot be reached, so the question is still open. Close it again in a moment.', true); };
  const TRADE = ['What would you do here?', ['Buy', 'Sell', 'Wait']];
  // alone, while recording: nobody to ask, so the moment is kept and the host says later what was right
  function callIt() { if (L) return askThem(...TRADE); if (!R) return; if (R.hold) { say('The recording is paused. Continue it first.', true); return; } hid = ''; keepCall(...TRADE); poll({ q: TRADE[0], a: TRADE[1], n: [0, 0, 0], done: true, solo: true }); say('Kept for practice. Say what was right once the chart has played out.'); }
  const tellRight = (i) => { if (R && R.call) Object.assign(R.call, { r: i, rs: ran(R) / 1000 }); if (Q && Q.solo) { poll({ ...Q, right: i }); say(''); return; } if (!L || !L.send({ t: 'right', i })) say('The site cannot be reached. Try again once you are live.', true); };
  function poll(m) {
    if (!m) { Q = null; show('poll', false); if (!guest) draw(); return; } if (m.done && hid === seen(m)) return; hid = ''; const fresh = !Q || Q.q !== m.q || (Q.done && !m.done), over = m.done && Q && !Q.done, at = document.activeElement, i = $('votes').contains(at) ? at.dataset.i : null, wasTold = !!Q && Q.right != null && Q.q === m.q; Q = m; if (sum && m.k) { const c = { k: m.k, q: m.q, a: m.a, n: m.n, right: m.right }, i = sum.calls.findIndex((x) => x.k === m.k); if (i < 0) sum.calls.push(c); else sum.calls[i] = c; } const all = (m.n || []).reduce((a, b) => a + b, 0); show('poll', true);
    $('poll-q').textContent = m.q; $('votes').innerHTML = m.solo ? '' : m.n ? m.a.map((a, k) => `<div><span>${esc(a)}${m.mine === k ? ' (your answer)' : ''}${m.right === k ? ' <b class="st-ok">Right</b>' : ''}</span><span>${m.n[k]} (${all ? Math.round(100 * m.n[k] / all) : 0}%)</span><progress max="${all || 1}" value="${m.n[k]}" aria-hidden="true"></progress></div>`).join('') : m.a.map((a, k) => `<button type="button" class="b" data-i="${k}" aria-pressed="${m.mine === k}">${esc(a)}</button>`).join('');
    const told = m.right != null, hit = told && m.n ? m.n[m.right] : 0; $('poll-t').textContent = m.solo ? told ? m.a[m.right] + ' was right. Watch the recording later and answer it yourself.' : '' : told ? (m.score ? (m.mine == null ? 'You did not answer this one.' : m.mine === m.right ? 'You called it.' : 'Not this time.') + (m.score.of ? ' ' + m.score.ok + ' of ' + m.score.of + ' right so far. Only you see your score.' : '') : hit + ' of ' + all + ' got it right.') : m.done ? all + (all === 1 ? ' answer.' : ' answers.') : m.n ? all + (all === 1 ? ' answer' : ' answers') + ' so far. Guests see the result when you close the question.' : m.mine == null ? 'Choose one. You see the result when the host closes the question.' : 'Your answer is sent. You can change it until the host closes the question.';
    const pickR = !guest && m.done && !told, had = $('poll-r').contains(at); show('poll-r', pickR); $('poll-r').innerHTML = pickR ? '<p>When the chart has played out, say what was right:</p>' + m.a.map((a, k) => `<button type="button" class="b" data-r="${k}">${esc(a)}</button>`).join('') : ''; if (had && !pickR) $('poll-q').focus({ preventScroll: true });
    show('poll-x', m.done || !!m.n); $('poll-x').textContent = m.done ? 'Hide' : 'Close and show the result'; if (i != null) { const b = $('votes').querySelector(`[data-i="${i}"]`); (b || $('poll-q')).focus({ preventScroll: true }); }
    if (guest && fresh && !m.done) say('The host asks: ' + m.q); else if (guest && told && !wasTold) say(m.mine == null ? 'The right answer: ' + m.a[m.right] + '.' : m.mine === m.right ? 'You called it: ' + m.a[m.right] + '.' : 'The right answer was ' + m.a[m.right] + '.'); else if (guest && over) say('The result of the question is in.'); if (!guest) { draw(); hand(at, 'poll-q'); if (pickR) $('poll').scrollIntoView({ block: 'nearest' }); }
  }
  // the trades called so far: a guest who came late catches up, and at the end it stays as their own score
  function past(list) { const mine = list.filter((c) => c.mine != null), ok = mine.filter((c) => c.mine === c.a).length; show('past', !!list.length); $('past-h').textContent = 'Trades called so far (' + list.length + ')'; $('past-s').textContent = mine.length ? 'You got ' + ok + ' of ' + mine.length + ' right. Only you see your score.' : 'You have not answered one yet.'; $('past-l').innerHTML = list.map((c) => `<li>${esc(c.q)} <b>${esc(c.a)}</b> was right.${c.mine == null ? '' : c.mine === c.a ? ' You called it.' : ' You said ' + esc(c.mine) + '.'}</li>`).join(''); }
  // a long class does not send the screen to sleep; the browser drops the hold when the tab is hidden, so it is taken again
  let wake = null; async function awake() { const want = !!(R || L); if (want && !wake && navigator.wakeLock && !document.hidden) { try { const w = wake = await navigator.wakeLock.request('screen'); w.onrelease = () => { if (wake === w) wake = null; }; } catch (e) {} } else if (!want && wake) { wake.release().catch(() => {}); wake = null; } }

  // ---- the host ----
  let C = null;   // the camera on the picture: { w: worker, t: the joined picture, cam: the camera's stream or null }
  let screen = null, mic = null, R = null, L = null, liveState = ''; const G = new Map();   // guest id -> { n, hand, mic, pc, take, video, el, tries }
  const raw = () => (screen ? screen.getVideoTracks()[0] : null), vTrack = () => (screen && C ? C.t : raw());   // raw: the screen itself; vTrack: what goes out, with the camera on it when that is on
  const hint = () => { const t = vTrack(); if (t) t.contentHint = $('hint').value; for (const g of G.values()) tune(g); };
  function tune(g) { if (!g.video) return; const p = g.video.sender.getParameters(); if (!p.encodings || !p.encodings.length) return; p.encodings[0].maxBitrate = rate(G.size); p.degradationPreference = $('hint').value === 'motion' ? 'maintain-framerate' : 'maintain-resolution'; g.video.sender.setParameters(p).catch(() => {}); }
  async function share() {
    let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 60 } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, surfaceSwitching: 'include', selfBrowserSurface: 'exclude', systemAudio: 'include' }); } catch (e) { say(e && e.name === 'NotAllowedError' ? 'No screen was shared.' : 'This browser could not share the screen.', true); return; }
    if (R) { s.getTracks().forEach((t) => t.stop()); say('Stop the recording first, then share something else.', true); return; }   // started while the picker was open: a swap would freeze its picture
    if (screen) screen.getTracks().forEach((t) => t.stop()); screen = s; const t = raw(); t.onended = () => { if (screen === s) unshare(); }; if (s.getAudioTracks().length) plug('screen', s); else unplug('screen');
    if (C) { feed(C.w, 'screen', t); ink = []; live = null; put({ ink }); } picture(); say(''); draw();   // a drawing belongs to the chart it was made on
  }
  // the picture that goes out has changed: the host's own view and every guest get the new one
  function picture() { const t = vTrack(); $('v').srcObject = new MediaStream([t]); hint(); for (const [id, g] of G) if (g.video) { g.video.sender.replaceTrack(t).then(() => tune(g), () => {}); aim(id); } }
  function unshare() { if (R) stopRec(); wipe(); if (C) { const c = C; C = null; end(c); } if (screen) screen.getTracks().forEach((t) => t.stop()); screen = null; unplug('screen'); $('v').srcObject = null; for (const [id, g] of G) if (g.video) { g.video.sender.replaceTrack(null).catch(() => {}); aim(id); } say('Screen sharing has stopped.'); draw(); }
  // the guest's browser must be told that no picture comes, or it keeps the last one on the screen as if it were live
  function aim(id) { const g = G.get(id), way = vTrack() ? 'sendonly' : 'inactive'; if (g && g.pc && g.video.direction !== way) { g.video.direction = way; offer(id, false); } }
  // ---- the host's camera, as a round picture in a corner of the shared screen (assets/studio-cam.js), so guests and the recording both have it. Chrome and Edge; elsewhere the button is not shown ----
  const CAN = !!(root.MediaStreamTrackProcessor && root.MediaStreamTrackGenerator && root.OffscreenCanvas); let seat = { at: 'bl', big: false }, busy = false; try { const v = JSON.parse(localStorage.getItem('studio-cam') || 'null'); if (v && /^[bt][lr]$/.test(v.at)) seat = { at: v.at, big: !!v.big }; } catch (e) {}
  const feed = (w, kind, t) => { const r = new root.MediaStreamTrackProcessor({ track: t }).readable; w.postMessage({ [kind]: r }, [r]); };
  const end = (c) => { if (c.cam) c.cam.getTracks().forEach((t) => t.stop()); c.cam = null; c.w.terminate(); c.t.stop(); };
  // the shared screen joined with what lies on it (camera, pointer, drawings). Also made for every recording: a recorder ends when its picture is swapped, so what may come later must go through the same picture
  let making = null; const desk = () => (C ? Promise.resolve(true) : making || (making = join1().finally(() => { making = null; })));
  async function join1() {
    const from = raw(); if (!CAN || !from || R) return false; let c = null;
    try {
      c = { cam: null, t: new root.MediaStreamTrackGenerator({ kind: 'video' }), w: new Worker('/assets/studio-cam.js') }; const up = new Promise((ok, no) => { c.w.onmessage = ok; c.w.onerror = no; setTimeout(no, 6000); }); c.w.postMessage({ out: c.t.writable, ...seat }, [c.t.writable]); feed(c.w, 'screen', from); await up;
      if (!raw() || R) throw 0; if (raw() !== from) feed(c.w, 'screen', raw()); c.w.onerror = () => { if (C === c) { C = null; wipe(); if (R) stopRec(); end(c); if (screen) picture(); say('The camera and the drawings stopped.', true); draw(); } }; C = c; picture(); return true;
    } catch (e) { if (c) end(c); return false; }
  }
  // nothing on the screen any more: it goes out as it is again
  function spare() { const c = C; if (!c || c.cam || R || tool || ink.length || !screen) return; C = null; picture(); end(c); }
  function camOff() { if (!C) return; if (C.cam) C.cam.getTracks().forEach((t) => t.stop()); C.cam = null; C.w.postMessage({ hide: true }); spare(); draw(); }
  async function camera() {
    if (busy) return; if (C && C.cam) { camOff(); return; } if (!screen || (R && !C)) return; busy = true; let s = null;
    try {
      s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } } }); const t = s.getVideoTracks()[0]; if (!(await desk()) || !C) throw 0;
      t.onended = () => { if (C && C.cam === s) { camOff(); say('The camera was disconnected.', true); } }; C.cam = s; C.w.postMessage({ hide: false }); feed(C.w, 'cam', t); say(L ? 'Your camera is on. Guests see it on the picture.' : 'Your camera is on the picture.');
    } catch (e) { if (s) s.getTracks().forEach((t) => t.stop()); say(e && e.name === 'NotAllowedError' ? 'The camera is blocked for this site. Allow it in the browser, then try again.' : e && e.name === 'NotFoundError' ? 'No camera was found.' : 'The camera did not start.', true); } busy = false; draw();
  }
  // ---- pointing and drawing on the shared picture: the host works on the picture in this page, and it goes out with the picture itself, so every guest and the recording have it ----
  let tool = '', ink = [], fades = false, tint = 0, live = null, due = 0;   // live: the drawing under the hand; places are parts of the picture, 0 to 1
  const mirror = () => !!raw() && raw().getSettings().displaySurface === 'monitor';   // the whole screen is shared, so this page is in its own picture
  const put = (m) => { if (C) C.w.postMessage(m); };
  function wipe() { ink = []; live = null; tool = ''; }
  async function take(t) { if (t && !(await desk())) { say('Drawing did not start. Share the screen again and try once more.', true); return; } tool = screen ? t : ''; live = null; put({ dot: null }); const first = tool && !$('pens').classList.contains('open'); spare(); draw(); if (first) say(mirror() ? 'You share your whole screen, so guests see this page too. Share only the chart\'s window or tab to draw on it.' : 'Point or draw on the picture. Guests see it at once.'); }
  function spot(e, keep) { const v = $('v'), r = v.getBoundingClientRect(), k = Math.min(r.width / v.videoWidth, r.height / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k, x = (e.clientX - r.left - (r.width - w) / 2) / w, y = (e.clientY - r.top - (r.height - h) / 2) / h; return !keep && (x < 0 || y < 0 || x > 1 || y > 1) ? null : [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]; }
  const soon = (f) => { cancelAnimationFrame(due); due = requestAnimationFrame(f); };   // one message a picture, however fast the hand
  function press(e) { if (e.button || tool === 'dot') return; const p = spot(e); if (!p) return; e.preventDefault(); try { $('ink').setPointerCapture(e.pointerId); } catch (x) {} live = { k: tool, c: tint, p: [p, p] }; ink.push(live); put({ ink }); $('pens').classList.add('off'); }
  function trace(e) { if (tool === 'dot') { const p = spot(e); soon(() => { if (tool === 'dot') put({ dot: p }); }); return; } if (!live) return; if (live.k !== 'pen') live.p[1] = spot(e, true); else if (live.p.length < 3000) for (const x of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) live.p.push(spot(x, true)); const m = live; soon(() => put({ last: m })); }
  function lift() { const m = live; live = null; $('pens').classList.remove('off'); if (!m) return; cancelAnimationFrame(due); const [a, b] = [m.p[0], m.p[m.p.length - 1]]; if (m.k !== 'pen' && Math.hypot(a[0] - b[0], a[1] - b[1]) < .008) ink.pop(); else if (fades) go(m, 1); put({ ink }); draw(); }   // a click is not an arrow
  // drawings that go away by themselves: the chart moves on, and an old line would point at nothing
  function go(m, o) { setTimeout(() => { if (!ink.includes(m)) return; if (o > .2) { m.o = o - .17; go(m, m.o); put({ ink }); } else { ink = ink.filter((x) => x !== m); put({ ink }); spare(); draw(); } }, o === 1 ? 4000 : 80); }
  function undo() { if (live) return; ink.pop(); put({ ink }); spare(); draw(); }
  function clear() { ink = []; live = null; put({ ink }); spare(); draw(); say('The drawings are gone.'); }
  let asking = false;   // one microphone at a time: a second click while the browser asks would open one that nothing turns off
  async function hostMic(swap) {
    if (asking) return;
    if (mic && swap !== true) { off(mic); mic = null; unplug('mic'); draw(); hear(); return; }
    asking = true; try { const me = await clean(await getMic()); if (mic) off(mic); mic = me; me.getAudioTracks()[0].onended = () => { if (mic === me) { off(me); mic = null; unplug('mic'); say('The microphone was disconnected.', true); draw(); } }; plug('mic', out(mic)); say(''); } catch (e) { if (swap !== true) mic = null; say(micWhy(e), true); } asking = false; mics(mic); draw(); hear();
  }
  // ---- is anyone heard? The microphone's sign fills as its owner speaks, a guest who speaks has a ring; a microphone that is on and gives nothing at all is told of, before the class is lost ----
  const DEAD = 6000, NONE = 5e-5;   // a working microphone in a quiet room still gives more than this; one switched off by its own button does not
  function hear() {
    const m = guest ? guest.mic : mic, now = Date.now(), b = [$(guest ? 'gmic' : 'mic')]; if (pip) b.push(M('mic'));
    const v = m && m.loud ? m.loud() : 0, up = v ? Math.min(1, Math.max(0, 1 + Math.log10(v) / 2)) : 0; for (const x of b) x.style.setProperty('--loud', Math.round(up * 100) + '%');   // 40 dB from empty to full
    if (m && m.raw) { const r = m.raw(); if (r === null || r > NONE) { m.at = now; if (m.dead) { m.dead = false; say('Your microphone is heard again.'); } } else if (!m.at) m.at = now; else if (now - m.at > DEAD && !m.dead) { m.dead = true; say('Your microphone is on, but no sound comes from it. Check its own mute button' + ($('dev').options.length > 1 ? ', or choose another microphone.' : '.'), true); } }
    for (const x of b) x.classList.toggle('dead', !!(m && m.dead));
    for (const li of $('who').children) { const f = mix.ear.get(+li.dataset.g), t = f && f(); if (t > .02) li.at = now; li.classList.toggle('talk', now - (li.at || 0) < 700); }
  }
  setInterval(() => { if (L || mic) hear(); }, 120);
  function connect(id) {
    const g = G.get(id); if (!g) return; hang(g, id); g.at = Date.now(); const pc = g.pc = new RTCPeerConnection(ICE); g.take = talker(pc, (s) => L && L.send({ t: 'sig', to: id, s }));
    const v = g.video = pc.addTransceiver('video', { direction: 'sendonly' }), caps = RTCRtpReceiver.getCapabilities && RTCRtpReceiver.getCapabilities('video');
    // AV1 first, then VP9: measured on a full HD chart (scripts/audit/studio-picture.cjs), small text is sharper 0.3 s after a change with AV1 at 1 Mbit/s than with VP9 at 8. A browser without it takes the next
    if (caps && v.setCodecPreferences) { const at = (c) => (/av1/i.test(c.mimeType) ? 0 : /vp9/i.test(c.mimeType) ? 1 : 2); try { v.setCodecPreferences([...caps.codecs].sort((a, b) => at(a) - at(b))); } catch (e) {} }
    if (vTrack()) v.sender.replaceTrack(vTrack());
    // voice goes out twice, each packet carrying the one before it: with 10% of the data lost, about 1% of the speech is guessed instead of 8% (measured). The guest's answer follows the same order
    const t = pc.addTransceiver(lineTo(id), { direction: 'sendrecv' }), ac = RTCRtpReceiver.getCapabilities && RTCRtpReceiver.getCapabilities('audio'), red = (c) => (/\/red$/i.test(c.mimeType) ? 0 : 1);
    if (ac && t.setCodecPreferences) try { t.setCodecPreferences([...ac.codecs].sort((a, b) => red(a) - red(b))); } catch (e) {}
    pc.ontrack = (e) => { if (e.track.kind !== 'audio') return; const s = new MediaStream([e.track]); g.el = g.el || new Audio(); g.el.srcObject = s; g.el.play().catch(() => {}); plug(id, s); };
    pc.onconnectionstatechange = () => { if (g.pc !== pc) return; if (pc.connectionState === 'connected') { g.tries = 0; g.at = 0; tune(g); } if (pc.connectionState === 'disconnected' && !g.at) g.at = Date.now(); if (pc.connectionState === 'failed') { g.tries++; if (g.tries === 1) offer(id, true); else if (g.tries < 4) connect(id); } draw(); };
    offer(id, false);
  }
  setInterval(() => { for (const [id, g] of G) if (g.at && Date.now() - g.at > SLOW && g.tries < 4) { g.tries++; if (g.tries < 4) connect(id); draw(); } }, 1000);
  async function offer(id, again) { const g = G.get(id), pc = g && g.pc; if (!pc) return; if (!again && pc.signalingState !== 'stable') { g.redo = true; return; } g.redo = false; try { await pc.setLocalDescription(await pc.createOffer({ iceRestart: again })); if (g.pc === pc && L) L.send({ t: 'sig', to: id, s: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch (e) {} }
  // whose line is weak, told to the host, who would otherwise talk on over a picture that stands still. Lost data, a long way round or next to no room, three times running; good three times running before it is taken back
  setInterval(async () => {
    if (!L) return; let news = false; await Promise.all([...G].map(async ([id, g]) => { const pc = g.pc; if (!pc || pc.connectionState !== 'connected') { g.bad = 0; g.weak = false; return; } let bad = false; try { (await pc.getStats()).forEach((x) => { if (x.type === 'remote-inbound-rtp' && (x.fractionLost > .08 || x.roundTripTime > .6)) bad = true; if (x.type === 'candidate-pair' && x.nominated && x.state === 'succeeded' && x.availableOutgoingBitrate < 15e4) bad = true; }); } catch (e) { return; }
      if (g.pc !== pc) return; g.bad = bad ? Math.min(3, Math.max(0, g.bad || 0) + 1) : Math.max(-3, Math.min(0, g.bad || 0) - 1); const was = !!g.weak; if (g.bad === 3) g.weak = true; else if (g.bad === -3) g.weak = false; if (was !== !!g.weak) { news = true; if (g.weak) g.fresh = true; } }));
    if (!news) return; const weak = [...G.values()].filter((g) => g.weak), fresh = weak.filter((g) => g.fresh); weak.forEach((g) => { g.fresh = false; }); if (fresh.length) say(G.size > 1 && weak.length === G.size ? 'Everyone\'s picture is slow, so it may be your own connection.' : fresh.map((g) => g.n).join(' and ') + (fresh.length > 1 ? ' have' : ' has') + ' a weak connection. The picture may lag for them.', true); draw();
  }, 3000);
  function hang(g, id) { if (g.pc) { g.pc.onconnectionstatechange = null; g.pc.close(); g.pc = null; } if (g.el) { g.el.srcObject = null; } cut(id); }
  // ---- what the class was, for the host when it ends: who came and for how long, the trades called, the questions in the chat. In this tab only (a reload keeps it), gone when the summary is closed ----
  function bank() { if (!sum) return; const now = Date.now(); for (const g of G.values()) { sum.who[g.n] = (sum.who[g.n] || 0) + now - (g.since || now); g.since = now; } try { sessionStorage.setItem('studio-sum', JSON.stringify(sum)); } catch (e) {} }
  function openSum(code) { if (sum && sum.code === code) return; try { sum = JSON.parse(sessionStorage.getItem('studio-sum') || 'null'); } catch (e) { sum = null; } if (!sum || sum.code !== code) sum = { code, at: Date.now(), who: Object.create(null), calls: [], asked: [], lost: 0 }; }
  setInterval(bank, 10000); addEventListener('pagehide', bank);
  function report(s) {
    const min = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m + (m === 1 ? ' minute' : ' minutes'); }, who = Object.entries(s.who), calls = s.calls.filter((c) => c.n.some(Boolean)), out = [['Who came', who.map(([n, ms]) => n + ', ' + min(ms))]];
    if (calls.length) out.push(['Questions to the class', calls.map((c) => { const all = c.n.reduce((a, b) => a + b, 0); return c.q + ' ' + c.a.map((a, i) => a + ' ' + c.n[i]).join(', ') + '. ' + (c.right == null ? 'No right answer given.' : c.a[c.right] + ' was right: ' + c.n[c.right] + ' of ' + all + '.'); })]);
    if (s.asked.length) out.push(['Asked in the chat', s.asked.map((q) => q.n + ': ' + q.v)]); if (s.lost) out.push(['Lost', [s.lost === 1 ? 'Someone said they were lost once.' : 'Someone said they were lost ' + s.lost + ' times.']]);
    return { head: (s.title || 'Your class') + ', ' + min(Date.now() - s.at), out };
  }
  function recap(s) {
    if (!s || !Object.keys(s.who).length) return; const r = report(s), d = $('sum'); $('sum-h').textContent = r.head; $('sum-b').innerHTML = r.out.map(([h, l]) => `<h3>${esc(h)}</h3><ul>${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('');
    $('sum-c').onclick = () => navigator.clipboard.writeText(r.head + '\n\n' + r.out.map(([h, l]) => h + '\n' + l.map((x) => '- ' + x).join('\n')).join('\n\n')).then(() => say('The summary is copied.', false, 'sum-say'), () => say('It could not be copied.', true, 'sum-say')); $('sum-x').onclick = () => { $('sum-b').innerHTML = ''; d.close(); }; d.onclose = () => { $('sum-b').innerHTML = ''; }; say('', false, 'sum-say'); d.showModal();
  }
  function gone(id) { const g = G.get(id); if (!g) return; bank(); hang(g, id); G.delete(id); G.forEach(tune); }
  function meet(c) { bank(); const old = G.get(c.id); if (old) hang(old, c.id); G.set(c.id, { n: c.n, hand: c.hand, mic: c.mic, feel: c.feel, tries: 0, since: Date.now() }); bank(); connect(c.id); G.forEach(tune); }
  function goLive() {
    let code = null; try { code = sessionStorage.getItem('studio-code'); } catch (e) {} audio(); liveState = 'Opening…';
    L = link(code, { open: (j) => { liveState = 'Live'; say('You are live. Send the link to your guests.'); try { sessionStorage.setItem('studio-code', j.code); } catch (e) {} openSum(j.code); const fresh = !$('url').value; $('url').value = location.origin + '/studio?room=' + j.code; $('url-t').textContent = $('url').value.replace(/^https?:\/\//, ''); if (fresh) $('col').scrollTop = 0; }, down: () => { liveState = 'Reconnecting…'; say('The session cannot be reached. Trying again…', true); draw(); }, fail: (t) => { endLive(); say(t, true); },
      msg: (m) => {
        if (m.t === 'on') { if (!m.ask) poll(null); const now = new Set(m.guests.map((c) => c.id)); for (const id of [...G.keys()]) if (!now.has(id)) gone(id); for (const c of m.guests) { const g = G.get(c.id); if (g && g.pc && g.pc.connectionState === 'connected') { Object.assign(g, { hand: c.hand, mic: c.mic, feel: c.feel }); if (g.pc.signalingState !== 'stable') offer(c.id, true); } else meet(c); } L.send({ t: 'title', v: $('title').value }); L.send({ t: 'rec', on: !!R && !R.hold }); }
        else if (m.t === 'guest') { meet(m); say(m.n + ' joined.'); } else if (m.t === 'gone') { const g = G.get(m.id); if (g) say(g.n + ' left.'); gone(m.id); } else if (m.t === 'state') { const g = G.get(m.id); if (g) { if (m.hand && !g.hand) say(m.n + ' raised a hand.'); if (m.feel === 'lost' && g.feel !== 'lost') { say(m.n + ' is lost.'); if (sum) sum.lost++; if (R && !R.hold && !(ran(R) - R.lost < 60000)) { R.lost = ran(R); R.rec.marks.push({ s: ran(R) / 1000, t: 'A student was lost' }); } } g.hand = m.hand; g.mic = m.mic; g.feel = m.feel; } }
        else if (m.t === 'poll') { poll(m); return; } else if (m.t === 'say' || m.t === 'said') { chat(m); return; } else if (m.t === 'sig') { const g = G.get(m.from); if (g && g.take && m.s.type !== 'offer') g.take(m.s, () => { if (g.redo) offer(m.from, false); }); } draw();
      } }); draw();
  }
  function endLive() { const told = !L || L.send({ t: 'bye' }); if (L) L.stop(); L = null; liveState = ''; for (const id of [...G.keys()]) gone(id); try { sessionStorage.removeItem('studio-code'); sessionStorage.removeItem('studio-sum'); } catch (e) {} sum = null; $('said').innerHTML = ''; $('url').value = ''; poll(null); draw(); return told; }   // the next session has a link of its own

  // ---- recording ----
  const ran = (r) => (r.hold || performance.now()) - r.t0 - r.gap;   // the recording's own time: pauses do not count
  const SHORT = 'That recording was too short to keep.';
  // a small picture for the library, from the start of the recording
  function still() { const v = $('v'); if (!v.videoWidth) return ''; try { const c = document.createElement('canvas'); c.width = 480; c.height = Math.round(480 * v.videoHeight / v.videoWidth); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72); } catch (e) { return ''; } }
  let arming = null;   // a recording about to start, while its picture is made ready: a second click calls it off
  async function startRec() {
    if (R || !screen) return; if (arming) { arming = null; say(SHORT); return; } const my = arming = {}; await desk(); if (arming !== my) { spare(); draw(); return; } arming = null; const t = vTrack(), type = TYPES.find((x) => root.MediaRecorder && MediaRecorder.isTypeSupported(x)); if (!t || R) return; if (!type) { say('This browser cannot record.', true); return; } audio();
    const at = Date.now(), rec = { id: at.toString(36) + Math.random().toString(36).slice(2, 6), title: $('title').value.trim() || 'Session ' + new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), cat: catOf($('cat').value), at, ms: 0, size: 0, type, marks: [], chat: [], calls: [], done: false };
    const r = R = { rec, q: Promise.resolve(), t0: performance.now(), gap: 0, hold: 0, bad: false, ix: /webm/.test(type) && root.StudioFile ? StudioFile.index() : null }; let m;
    try { await putRec(rec); if (R !== r) throw 0; m = r.m = new MediaRecorder(new MediaStream([t, mix.rec.stream.getAudioTracks()[0]]), { mimeType: type, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128e3, videoKeyFrameIntervalDuration: 3000 }); } catch (e) { drop(rec.id).catch(() => {}); if (R === r) { R = null; say('The recording could not start.', true); draw(); } else say(SHORT); return; }   // stopped before it began: nothing may go on recording unseen
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (navigator.locks) navigator.locks.request('studio-' + rec.id, () => new Promise((ok) => { r.free = ok; }));   // tells another tab this one is still recording
    m.ondataavailable = (e) => { if (!e.data.size || r.bad) return; rec.size += e.data.size; rec.ms = ran(r); if (!rec.pic) rec.pic = still(); const snap = { ...rec, marks: rec.marks.slice(), chat: rec.chat.slice(), calls: rec.calls.map((c) => ({ ...c })) }; r.q = r.q.then(async () => { if (r.ix) try { r.ix.add(new Uint8Array(await e.data.arrayBuffer())); snap.x = { ...r.ix.x, at: r.ix.x.at.slice(), c: r.ix.x.c.slice() }; } catch (err) { r.ix = null; } }).then(() => addPart(snap, e.data)).then(() => { r.kept = snap; }).catch(() => { if (r.bad) return; r.bad = true; say('This device is out of space. The recording stopped; what was saved is kept.', true); stopRec(); }); };
    m.onstop = () => { const self = R === r; if (self) stopRec(); spare();   // the browser's recorder gave up by itself
      r.q = r.q.then(() => (r.kept ? putRec({ ...rec, x: r.ix ? r.kept.x : undefined, size: r.kept.size, ms: r.bad ? r.kept.ms : rec.ms, done: true }) : drop(rec.id))).catch(() => {}).then(() => { if (r.free) r.free(); if (r.bad) { if (!r.kept) say('This device is out of space. Nothing was recorded.', true); } else say(!r.kept ? SHORT : self ? 'The browser stopped the recording. What was recorded is saved to ' + rec.cat + '.' : 'Saved to ' + rec.cat + '.', self); library(); }); };
    m.start(2000); if (L) L.send({ t: 'rec', on: true }); say(''); draw();
  }
  function stopRec() { if (!R) return; const r = R; R = null; if (Q && Q.solo) poll(null); r.rec.ms = ran(r); if (r.m && r.m.state !== 'inactive') r.m.stop(); if (L) L.send({ t: 'rec', on: false }); draw(); }
  function pause() {
    const r = R; if (!r || !r.m) return; const now = performance.now(); if (r.hold) { r.gap += now - r.hold; r.hold = 0; r.m.resume(); say('Recording again.'); } else { r.m.requestData(); r.m.pause(); r.hold = now; say('Recording paused. Nothing is kept until you continue.'); }
    if (L) L.send({ t: 'rec', on: !r.hold }); draw();
  }
  function mark() { if (!R) return; const s = ran(R) / 1000; R.rec.marks.push({ s, t: 'Moment ' + (R.rec.marks.length + 1) }); say('Marked at ' + clock(s * 1000) + '.'); }

  // ---- the host's page ----
  let owner = false, set = false;   // set: the settings are folded away, so the guests and the chat move up while live
  function draw() {
    if (guest) return; const on = !!screen, at = document.activeElement, row = !!at && $('who').contains(at); show('v', on); show('empty', !on); show('change', on); $('change').disabled = !!R; $('change').title = R ? 'Stop the recording first' : 'Share another screen'; $('rec').disabled = !on; name('rec', R ? 'Stop' : 'Record', R ? 'Stop recording' : 'Record'); $('rec').classList.toggle('stop', !!R); show('mark', !!R); show('pop', !!PIP && !!(L || R || pip)); name('pop', pip ? 'Close mini' : 'Mini window', pip ? 'Close mini window' : 'Mini window: chat and buttons above your charts'); show('pause', !!R); name('pause', R && R.hold ? 'Continue' : 'Pause', R && R.hold ? 'Continue recording' : 'Pause recording'); $('pause').classList.toggle('held', !!(R && R.hold));
    const lens = !!(C && C.cam), no = !on || (!!R && !C); show('cam', CAN); show('pens', CAN && on && (!R || !!C)); show('ink', !!tool); $('pens').classList.toggle('open', !!tool); $('ink').dataset.tool = tool; for (const b of $('pens').querySelectorAll('[data-tool]')) { b.hidden = !tool; b.setAttribute('aria-pressed', b.dataset.tool === tool); } for (const b of $('pens').querySelectorAll('[data-tint]')) { b.hidden = !tool || tool === 'dot'; b.setAttribute('aria-pressed', +b.dataset.tint === tint); } show('wide', !!tool && !mirror()); show('fade', !!tool && tool !== 'dot'); $('fade').setAttribute('aria-pressed', fades); show('undo', !!tool && !!ink.length); show('clear', !!ink.length); name('draw', tool ? 'Done' : 'Draw', tool ? 'Stop drawing' : 'Point and draw on the picture'); name('cam', 'Camera', lens ? 'Turn camera off' : no ? (R ? 'Camera: turn it on before you record' : 'Camera: share your screen first') : 'Turn camera on'); $('cam').disabled = no; $('cam').classList.toggle('on', lens); show('seat', lens);
    name('mic', mic ? 'Mute' : 'Unmute', mic ? 'Mute microphone' : 'Unmute microphone'); $('mic').classList.toggle('on', !!mic); show('live', owner); if (set !== !!L) { set = !!L; show('set-s', set); $('set').open = !set; } show('chat', !!L); show('ask', !!L && !!$('url').value); show('call', (L ? !!$('url').value : !!R) && (!Q || (Q.done && Q.right != null))); awake(); name('go', L ? 'End' : 'Go live', L ? 'End session' : 'Go live'); $('go').classList.toggle('stop', !!L); $('go').classList.toggle('p', !L); show('on', !!L && !!$('url').value); $('on').style.display = L && $('url').value ? 'grid' : 'none';
    $('n').textContent = liveState !== 'Live' ? liveState : G.size ? G.size + ' of 6 guests here.' : 'Nobody has joined yet. Send the link to a member.';
    // one row a guest, changed in place: a row that is drawn again under a finger or the keyboard loses the press
    const ul = $('who'), old = new Map([...ul.children].map((li) => [+li.dataset.g, li])); for (const [id, li] of old) if (!G.has(id)) li.remove();
    const lost = [...G.values()].filter((g) => g.feel === 'lost').length; if (lost) $('n').textContent += ' ' + lost + (lost === 1 ? ' is lost.' : ' are lost.');
    for (const [id, g] of G) {
      let li = old.get(id); if (!li) { li = document.createElement('li'); li.dataset.g = id; li.innerHTML = `<i class="st-av" aria-hidden="true">${esc([...g.n][0] || '')}</i><span>${esc(g.n)}<small></small></span><button type="button" class="b" data-low="${id}" aria-label="Lower hand of ${esc(g.n)}">Lower hand</button><button type="button" class="b" data-out="${id}" aria-label="Remove ${esc(g.n)}">Remove</button>`; ul.append(li); }
      const t = [g.pc && g.pc.connectionState === 'connected' ? g.mic || g.hand || g.feel || g.weak ? '' : 'Watching' : g.tries >= 4 ? 'Cannot connect from their network' : g.tries ? 'Cannot connect yet, trying again' : 'Connecting…', g.mic ? 'microphone on' : '', g.hand ? 'hand raised' : '', g.feel === 'lost' ? 'lost' : g.feel ? 'got it' : '', g.weak ? 'weak connection' : ''].filter(Boolean).join(', '), s = li.querySelector('small'); if (s.textContent !== t) s.textContent = t; const lo = li.querySelector('[data-low]'); lo.hidden = !g.hand && g.feel !== 'lost'; if (!lo.hidden && lo.textContent !== (g.hand ? 'Lower hand' : 'Clear')) { lo.textContent = g.hand ? 'Lower hand' : 'Clear'; lo.setAttribute('aria-label', g.hand ? 'Lower hand of ' + g.n : 'Clear: ' + g.n + ' is lost'); } li.classList.toggle('lost', g.feel === 'lost');
    }
    $('info').textContent = owner ? 'Up to 6 signed-in members. Guests see when you record. Video goes straight between browsers, so you and your guests can see each other\'s internet address.' : 'Only the desk\'s owner can go live. You can record your own screen here.'; tags(); news();
    hand(at, row ? L && !$('on').hidden ? 'n' : 'go' : at === $('share') && on ? 'change' : at === $('mark') || at === $('pause') ? 'rec' : at && at.closest && at.closest('#st-chat, #st-on, .st-foot') && owner ? 'go' : on ? 'rec' : 'share');
  }
  function tags() { const t = []; $('seg').firstChild.classList.toggle('air', !!(L && !guest) || !!R); if (guest) { if (guest.live && guest.rec) t.push('<span class="rec">This session is being recorded</span>'); if (guest.stat) t.push(`<span class="stat">${esc(guest.stat)}</span>`); if (unread && document.fullscreenElement) t.push(`<span>${esc($('new').textContent)}</span>`); if (Q && !Q.done && Q.mine == null && document.fullscreenElement) t.push('<span>The host asked a question. Exit full screen to answer.</span>'); } else { if (L && liveState === 'Live') t.push('<span>Live</span>'); if (R) t.push(R.hold ? `<span>Recording paused at ${clock(ran(R))}</span>` : `<span class="rec">Recording ${clock(ran(R))}</span>`); } const h = t.join(''); if ($('tags').innerHTML !== h) $('tags').innerHTML = h; mini(); }

  // ---- the small window: the host looks at a chart, not at this page, so the chat, raised hands and the main buttons can float above other windows (Chrome, Edge) ----
  let pip = null; const PIP = root.documentPictureInPicture, M = (id) => pip.document.getElementById('sm-' + id);
  async function popOut() {
    if (pip) { pip.close(); return; } let w; try { w = await PIP.requestWindow({ width: 340, height: 460 }); } catch (e) { say('The small window did not open.', true); return; }
    const d = w.document, from = document.documentElement; for (const a of from.attributes) d.documentElement.setAttribute(a.name, a.value); for (const k in document.body.dataset) d.body.dataset[k] = document.body.dataset[k]; d.title = 'Studio';
    // the text of the page's styles, from the browser's own store: the window looks right at once, also on a slow line (cssText would lose some font rules)
    const css = await Promise.all([...document.querySelectorAll('link[rel="stylesheet"], style')].map((x) => (x.href ? fetch(x.href, { cache: 'force-cache' }).then((r) => (r.ok ? r.text() : '')).catch(() => '') : x.textContent))); if (w.closed) return; for (const t of css) { const c = d.createElement('style'); c.textContent = t; d.head.append(c); }
    d.body.innerHTML = `<main class="st st-mini"><h1 class="st-sr">Studio</h1><p id="sm-state"></p><ul class="st-who" id="sm-hands" aria-label="Raised hands and lost guests"></ul><p id="sm-poll" hidden></p><div class="st-right" id="sm-ask" role="group" aria-label="Question to the class" hidden></div><div class="st-said" id="sm-said" role="log" aria-label="Messages" tabindex="0"></div><form class="st-link" id="sm-form"><input id="sm-msg" maxlength="500" autocomplete="off" placeholder="Write a message" aria-label="Write a message"><button type="submit" class="b">Send</button></form><div class="st-bar"><button type="button" class="b d" id="sm-mic"></button><button type="button" class="b d" id="sm-rec"></button><button type="button" class="b d" id="sm-pause"></button><button type="button" class="b d" id="sm-mark">Mark</button></div><p class="st-say" id="sm-say" role="status"></p></main>`;
    pip = w; w.addEventListener('pagehide', () => { if (pip === w) pip = null; draw(); }); M('said').innerHTML = $('said').innerHTML;
    M('mic').onclick = () => hostMic(); M('rec').onclick = () => $('rec').click(); M('pause').onclick = pause; M('mark').onclick = mark; M('ask').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.r) tellRight(+b.dataset.r); else if (b.dataset.x) closeIt(); else if (b.dataset.h) { hid = seen(Q); poll(null); mini(); } else callIt(); }; M('hands').onclick = (e) => { const b = e.target.closest('[data-low]'); if (b) lower(+b.dataset.low); };
    M('form').onsubmit = (e) => { e.preventDefault(); const v = M('msg').value.trim(); if (!v || !L) return; if (L.send({ t: 'say', v })) M('msg').value = ''; else say('The site cannot be reached. Send it again once you are live.', true); };
    const kind = raw() && raw().getSettings().displaySurface; draw(); say(kind === 'monitor' ? 'You are sharing your whole screen, so guests can see this window. Share one window or tab to keep it to yourself.' : ''); M('said').scrollTop = M('said').scrollHeight; if (L) M('msg').focus();
  }
  function mini() {
    if (!pip) return; const put = (id, t) => { if (M(id).textContent !== t) M(id).textContent = t; }, up = [...G].filter(([, g]) => g.hand || g.feel === 'lost'), key = up.map(([id, g]) => id + g.n + !!g.hand).join('|');
    put('state', [L ? (liveState === 'Live' ? 'Live, ' + G.size + (G.size === 1 ? ' guest' : ' guests') : liveState) : 'Not live', R ? (R.hold ? 'recording paused at ' : 'recording ') + clock(ran(R)) : 'not recording'].join(', ')); put('mic', mic ? 'Mute' : 'Unmute'); M('mic').setAttribute('aria-label', $('mic').title); M('mic').classList.toggle('on', !!mic);
    put('rec', R ? 'Stop' : 'Record'); M('rec').setAttribute('aria-label', $('rec').title); M('pause').classList.toggle('held', !!(R && R.hold)); M('rec').classList.toggle('stop', !!R); M('rec').disabled = !screen; put('pause', R && R.hold ? 'Continue' : 'Pause'); M('pause').hidden = M('mark').hidden = !R; M('said').hidden = M('form').hidden = !L;
    if (M('hands').dataset.k !== key) { M('hands').dataset.k = key; M('hands').innerHTML = up.map(([id, g]) => `<li><span>${esc(g.n)} ${g.hand ? 'raised a hand' : 'is lost'}</span><button type="button" class="b" data-low="${id}" aria-label="${g.hand ? 'Lower hand of ' + esc(g.n) : 'Clear: ' + esc(g.n) + ' is lost'}">${g.hand ? 'Lower' : 'Clear'}</button></li>`).join(''); }
    M('poll').hidden = !Q || !!Q.solo; if (Q && Q.n) put('poll', Q.q + ' ' + Q.a.map((a, k) => a + ' ' + Q.n[k]).join(', ') + (Q.right != null ? '. Right: ' + Q.a[Q.right] : Q.done ? ' (closed)' : ''));
    const step = (L ? liveState !== 'Live' : !R) ? '' : !Q ? 'call' : !Q.done ? 'open' : Q.right == null ? 'right' + Q.q : 'told'; if (M('ask').dataset.k !== step) { const had = M('ask').contains(pip.document.activeElement); M('ask').dataset.k = step; M('ask').hidden = !step; M('ask').innerHTML = !step ? '' : step === 'open' ? '<button type="button" class="b" data-x="1">Close the question</button>' : step.startsWith('right') ? '<p>What was right?</p>' + Q.a.map((a, k) => `<button type="button" class="b" data-r="${k}">${esc(a)}</button>`).join('') + '<button type="button" class="b" data-h="1">Skip</button>' : '<button type="button" class="b">Call the trade</button>'; if (had && step) M('ask').querySelector('button').focus(); }
  }
  function lower(id) { const g = G.get(id); if (g) { g.hand = false; g.feel = ''; } if (L) L.send({ t: 'low', id }); draw(); }

  // ---- two views: the live screen and the recordings ----
  function view(v) { document.querySelector('main.st').dataset.view = v; for (const b of $('seg').children) b.setAttribute('aria-pressed', b.dataset.v === v); news(); }
  // ---- the library ----
  let LIST = [], cat = '', open = null, url = null;
  async function library() {
    try { LIST = await recs(); } catch (e) { $('note').textContent = 'Recordings cannot be kept in this browser window (private browsing?).'; return; }
    const held = navigator.locks ? new Set((await navigator.locks.query()).held.map((l) => l.name)) : null;
    for (const r of LIST) if (!r.done && !(R && R.rec.id === r.id) && held && !held.has('studio-' + r.id)) { if (r.size) { r.done = true; r.cutoff = true; await putRec(r).catch(() => {}); } else await drop(r.id).catch(() => {}); }   // a closed tab or a crash: keep what was saved
    LIST = LIST.filter((r) => r.done); if (cat && !LIST.some((r) => r.cat === cat)) cat = ''; list(); let s = 'Recordings are kept in this browser on this device only. Download the ones that matter: clearing the browser\'s data deletes them.';
    if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate().catch(() => null); if (e && e.quota) s += ' About ' + size(e.quota - e.usage) + ' free.'; }
    if (LIST.length && navigator.storage && navigator.storage.persisted && !(await navigator.storage.persisted().catch(() => true))) s += ' This browser may also delete them if the device runs low on space.'; $('note').textContent = s;
  }
  function list() {
    const at = document.activeElement, row = at && $('list').contains(at) ? at.dataset.id : null;
    const cats = [...new Set([...CATS, ...LIST.map((r) => r.cat)])]; $('cats').innerHTML = cats.map((c) => `<option value="${esc(c)}">`).join(''); const n = (c) => LIST.filter((r) => !c || r.cat === c).length;
    $('chips').innerHTML = ['', ...cats].filter((c) => !c || c === cat || n(c)).map((c) => `<button type="button" class="b" data-c="${esc(c)}" aria-pressed="${c === cat}">${esc(c || 'All')} ${n(c)}</button>`).join('');
    const rows = pick(LIST, cat, $('q').value); $('list').innerHTML = rows.map((r) => `<li><button type="button" data-id="${esc(r.id)}"><i class="st-pic">${r.pic ? `<img src="${esc(r.pic)}" alt="">` : ''}<span>${clock(r.trim ? r.trim.ms : r.ms)}</span></i><b>${esc(r.title)}</b><span>${esc(r.cat)} · ${new Date(r.at).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })} · ${size(r.size)}</span></button></li>`).join('') || `<li class="st-note">${LIST.length ? 'Nothing matches.' : 'No recordings yet. Share your screen, then start recording.'}</li>`;
    if (row) ([...$('list').querySelectorAll('[data-id]')].find((x) => x.dataset.id === row) || $('lib-h')).focus({ preventScroll: true });   // drawn again: the keyboard stays on its row
    return rows.length;
  }
  // the open recording has edits that are not saved: the first Close (or Escape) says so, the second drops them
  const edited = () => !!open && ($('e-title').value.trim() !== open.title || $('e-cat').value.trim() !== open.cat || $('e-note').value.trim() !== (open.note || '') || [...$('marks').querySelectorAll('input')].some((x) => x.value.trim() !== open.marks[+x.dataset.i].t));
  const keepOpen = () => { if (!edited() || $('x').dataset.sure) return false; $('x').dataset.sure = 1; $('x').textContent = 'Close without saving'; say('Your changes are not saved yet.'); return true; };
  // the moments and the chat, on the clock of the recording as it is trimmed now
  function moments(r) {
    const from = r.trim ? r.trim.from / 1000 : 0, end = r.trim ? r.trim.ms / 1000 : 1e9, on = (m) => m.s >= from - 1 && m.s - from <= end, at = (m) => Math.max(0, m.s - from), go = (m) => `<button type="button" class="b" data-s="${at(m)}" aria-label="Go to ${clock(at(m) * 1000)}">${clock(at(m) * 1000)}</button>`, marks = (r.marks || []).map((m, i) => (on(m) ? `<div>${go(m)}<input data-i="${i}" maxlength="60" value="${esc(m.t)}" aria-label="Name of the moment at ${clock(at(m) * 1000)}"></div>` : '')).join('');
    $('marks').innerHTML = (marks && '<p class="st-note">Moments. Press a time to go there; type to rename it.</p>') + marks + (r.cutoff ? '<p class="st-note">This recording ended early because the page was closed.</p>' : '');
    const talk = $('talk'), c = (r.chat || []).filter(on); talk.hidden = !c.length; talk.querySelector('summary').textContent = 'Chat from this session (' + c.length + ')'; talk.querySelector('div').innerHTML = c.map((m) => `<div>${go(m)}<span><b>${esc(m.n)}${m.h ? ' (host)' : ''}</b> ${esc(m.v)}</span></div>`).join('');
    practice(r); show('trim', !!(r.x && r.x.c && r.x.c.length)); show('t-undo', !!r.trim); $('t-say').textContent = r.trim ? 'Trimmed from ' + clock(r.ms) + ' to ' + clock(r.trim.ms) + '. The full recording stays on this device.' : 'Pause where the lesson begins or ends, then press a button.';
  }
  // practice: the recording stops where a trade was called, the watcher answers, and hears what was right when the recording gets there
  let P = null;
  function practice(r) {
    const from = r.trim ? r.trim.from / 1000 : 0, end = r.trim ? r.trim.ms / 1000 : 1e9; P = { on: false, was: 0, now: null, list: (r.calls || []).filter((c) => c.r != null && c.s >= from && c.s - from < end).map((c) => ({ ...c, at: c.s - from, ra: Math.min(end - .3, c.rs - from) })).map((c) => ({ ...c, at: Math.max(.05, c.at) })) };
    show('prac', !!P.list.length); $('prac-on').checked = false; $('prac-n').textContent = 'Practice: stop at each called trade (' + P.list.length + ')'; pracSay(r.prac ? 'Last time you got ' + r.prac.ok + ' of ' + r.prac.of + ' right.' : '');
  }
  const pracSay = (t, a) => { $('prac-q').textContent = t; $('prac-a').innerHTML = (a || []).map((x, i) => `<button type="button" class="b" data-p="${i}">${esc(x)}</button>`).join(''); };
  function reveal(c) { c.told = true; const done = P.list.filter((x) => x.told), ok = done.filter((x) => x.mine === x.r).length; pracSay(c.a[c.r] + ' was right. ' + (c.mine === c.r ? 'You called it.' : 'You said ' + c.a[c.mine] + '.') + ' ' + ok + ' of ' + done.length + ' so far.'); if (done.length === P.list.length && open) { open.prac = { ok, of: done.length, at: Date.now() }; putRec(open).catch(() => {}); } }
  function watched() {
    const v = $('play'), t = v.currentTime, was = P ? P.was : 0; if (!P) return; P.was = t; if (!P.on || v.seeking || t <= was || t - was > 2.5) return;   // a jump asks nothing
    for (const c of P.list) if (c.mine != null && !c.told && c.ra <= t) reveal(c);
    const c = P.list.find((x) => x.mine == null && x.at > was && x.at <= t); if (!c) return; v.pause(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); P.now = c; pracSay(c.q, c.a); $('prac-a').firstChild.focus({ preventScroll: true }); $('prac').scrollIntoView({ block: 'nearest' });
  }
  let cutting = false;
  async function trim(side) {
    const r = open, v = $('play'); if (!r || cutting) return; cutting = true; const now = (r.trim ? r.trim.from : 0) + v.currentTime * 1000, old = r.trim, names = [...$('marks').querySelectorAll('input')].map((x) => [x.dataset.i, x.value]);
    try {
      let t = null, b = null; const raw = await rawOf(r);
      if (side) { const lo = side === 'a' ? now : old ? old.a : 0, hi = side === 'b' ? now : old ? old.b : 1e12, c = hi - lo >= 1000 && await StudioFile.cut(raw, r.x, lo, hi); if (!c || c.ms < 1000) { say('That would leave nothing to watch. Move to another place first.', true, 'dlg-say'); return; } if (c.ms === (old ? old.ms : r.x.ms + 33)) { say(side === 'a' ? 'It already starts here.' : 'It already ends here.', false, 'dlg-say'); return; } t = { a: lo, b: hi, from: c.from, ms: c.ms }; b = c.blob; } else b = await StudioFile.whole(raw, r.x);
      if (open !== r) return; r.trim = t; try { await putRec(r); } catch (e) { r.trim = old; say('The change was not saved.', true, 'dlg-say'); return; } if (open !== r) return;
      const was = url; url = URL.createObjectURL(b); v.src = url; if (was) URL.revokeObjectURL(was); if (side === 'b') v.currentTime = Math.max(0, t.ms / 1000 - 2); v.playbackRate = +$('speed').value; const at = document.activeElement; moments(r); names.forEach(([i, x]) => { const e = $('marks').querySelector(`[data-i="${+i}"]`); if (e) e.value = x; }); if (at === $('t-undo') && !t) $('t-a').focus();
      say(t ? 'Trimmed to ' + clock(t.ms) + '.' : 'The full recording is back.', false, 'dlg-say'); list();
    } catch (e) { say('The recording could not be trimmed.', true, 'dlg-say'); } finally { cutting = false; }
  }
  async function play(id) {
    const r = open = LIST.find((x) => x.id === id); if (!r) return; const v = $('play'); let b; try { b = await blobOf(r); } catch (e) { say('This recording could not be opened.', true, 'lib-say'); return; } if (open !== r) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
    // a browser's own recording carries no length; reading to its end once gives the player its seek bar
    v.onloadedmetadata = () => { v.onloadedmetadata = null; if (v.duration === Infinity) { v.ontimeupdate = () => { v.ontimeupdate = null; v.currentTime = 0; }; v.currentTime = 1e10; } }; v.src = url; v.defaultPlaybackRate = v.playbackRate = +$('speed').value;
    $('dlg-h').textContent = r.title; $('e-title').value = r.title; $('e-cat').value = r.cat; $('e-note').value = r.note || ''; $('del').textContent = 'Delete'; delete $('del').dataset.sure; $('x').textContent = 'Close'; delete $('x').dataset.sure; say('', false, 'lib-say'); say('', false, 'dlg-say'); $('talk').open = false; moments(r);
    $('dlg').showModal();
  }

  // ---- a guest ----
  let guest = null;
  function watch(code) {
    guest = { code, live: false, rec: false, n: 0, hand: false, mic: null, pc: null, stat: '' }; document.querySelector('main.st').classList.add('guest'); $('h').textContent = 'Live session'; $('lead').textContent = 'You see the host\'s screen and hear everyone. Your microphone is off until you turn it on. The picture comes straight from the host\'s browser, so you and the host can see each other\'s internet address.'; show('side', false); show('lib', false); show('bar-h', false); show('share', false); show('join', true); $('empty-t').textContent = 'You are invited to a live session.'; show('seg', false); $('snd').append($('dev-l')); tags();
  }
  function join() {
    const S = guest, state = () => L && L.send({ t: 'me', hand: S.hand, mic: !!S.mic, feel: S.feel || '' }); show('join', false); show('bar-g', true); show('chat', true); show('feel', true);
    // how it goes, for the host alone: "lost" stays until it is taken back or the host clears it, "got it" fades by itself
    let fade = 0; const feel = (v) => { clearTimeout(fade); S.feel = v; for (const b of $('feel-b').children) b.setAttribute('aria-pressed', b.dataset.feel === v); if (v === 'ok') fade = setTimeout(() => { feel(''); state(); }, 30000); }; $('feel-b').onclick = (e) => { const b = e.target.closest('[data-feel]'); if (!b) return; feel(S.feel === b.dataset.feel ? '' : b.dataset.feel); say(state() ? S.feel === 'lost' ? 'The host can see that you are lost.' : S.feel ? 'The host can see that you got it.' : 'Taken back.' : 'The host cannot be reached now. They will see it when the connection is back.'); };
    // the chart closer up: on a phone a whole screen is a few centimetres wide. Two fingers, a double tap, the wheel or the buttons; dragged when it is larger. The picture that comes in stays whole
    const Z = { s: 1, x: 0, y: 0 }, at = new Map(), box = $('stage'); let tap = null, pin = null;
    const lay = () => { const W = box.clientWidth, H = box.clientHeight; Z.x = Math.min(0, Math.max(W - W * Z.s, Z.x)); Z.y = Math.min(0, Math.max(H - H * Z.s, Z.y)); $('v').style.transform = Z.s > 1 ? `translate(${Z.x}px, ${Z.y}px) scale(${Z.s})` : ''; box.classList.toggle('near', Z.s > 1); const f = document.activeElement; show('whole', Z.s > 1); hand(f, 'near'); $('near').disabled = Z.s >= 6; };
    const near = (s, x, y) => { s = Math.min(6, Math.max(1, s)); if (s < 1.05) s = 1; const k = s / Z.s; Z.x = x - (x - Z.x) * k; Z.y = y - (y - Z.y) * k; Z.s = s; lay(); };   // the point under the finger stays there
    const mid = () => { const [a, b] = [...at.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; }, spotIn = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    S.whole = () => { if (Z.s > 1) { Z.s = 1; lay(); } }; S.lay = lay; $('near').onclick = () => { near(Z.s * 1.6, box.clientWidth / 2, box.clientHeight / 2); }; $('whole').onclick = S.whole;
    $('zoom').onkeydown = (e) => { const d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (d && Z.s > 1) { e.preventDefault(); Z.x += d[0]; Z.y += d[1]; lay(); } };
    box.addEventListener('pointerdown', (e) => { if (!S.pic || e.button || e.target.closest('button, a')) return; at.set(e.pointerId, spotIn(e)); try { box.setPointerCapture(e.pointerId); } catch (x) {} if (at.size === 2) { pin = mid(); tap = null; } else if (at.size === 1) { const p = spotIn(e), two = tap && e.timeStamp - tap.t < 350 && Math.hypot(p.x - tap.x, p.y - tap.y) < 30; tap = { ...p, t: e.timeStamp, two }; } });
    box.addEventListener('pointermove', (e) => { const was = at.get(e.pointerId); if (!was) return; const p = spotIn(e); at.set(e.pointerId, p); if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > 12) tap = null; if (at.size === 2 && pin) { const m = mid(); Z.x += m.x - pin.x; Z.y += m.y - pin.y; near(Z.s * m.d / pin.d, m.x, m.y); pin = m; } else if (at.size === 1 && Z.s > 1) { Z.x += p.x - was.x; Z.y += p.y - was.y; lay(); } });
    const up = (e) => { if (!at.delete(e.pointerId)) return; pin = null; if (e.type === 'pointercancel') tap = null; if (tap && tap.two) { if (Z.s > 1) S.whole(); else near(2.5, tap.x, tap.y); tap = null; } }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('wheel', (e) => { if (!S.pic) return; e.preventDefault(); const p = spotIn(e); near(Z.s * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0025)), p.x, p.y); }, { passive: false }); new ResizeObserver(lay).observe(box);
    $('keep').onclick = () => { const v = $('v'), c = document.createElement('canvas'); if (!v.videoWidth) return; c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); c.toBlob((b) => { if (!b) { say('The chart could not be saved.', true); return; } const a = document.createElement('a'), d = new Date(), p = (n) => String(n).padStart(2, '0'); a.href = URL.createObjectURL(b); a.download = `studio-chart-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('The chart is saved to your downloads.'); }, 'image/png'); }; $('gmic').focus({ preventScroll: true }); $('v').muted = false; const loud = () => $('v').play().then(() => show('loud', false), (e) => { if (e && e.name === 'NotAllowedError') show('loud', true); }); $('loud').onclick = loud;
    const face = () => { const at = document.activeElement, st = S.pc && S.pc.connectionState, pic = st === 'connected' && S.pic, blocked = S.live && !S.away && st !== 'connected' && !!S.at && Date.now() - S.at > SLOW; show('over', blocked); show('v', !!pic); show('empty', !pic); $('keep').disabled = !pic; show('zoom', !!pic); if (!pic && S.whole) S.whole(); if (!pic) $('empty-t').textContent = !S.live ? S.ended ? 'The session has ended.' : 'The host is not here yet. This starts by itself.' : st === 'connected' ? 'Waiting for the host to share a screen.' : S.away ? 'The host has left or lost the connection. The session comes back by itself when they return.' : blocked ? 'Your network blocks a direct connection to the host. Try another network, such as a phone hotspot.' : 'Connecting…'; const now = pic ? 'The host\'s screen is showing.' : $('empty-t').textContent; if (S.told !== now) tell(S.told = now);
      show('gmic', !S.ended); show('hand', !S.ended); show('lead', !S.ended); show('full', !!pic || !!document.fullscreenElement);
      $('h').textContent = S.title || 'Live session'; name('gmic', S.mic ? 'Mute' : 'Unmute', S.mic ? 'Mute microphone' : 'Unmute microphone'); $('gmic').classList.toggle('on', !!S.mic); $('hand').textContent = S.hand ? 'Lower hand' : 'Raise hand'; $('hand').classList.toggle('on', S.hand); tags(); hand(at, 'leave'); };
    const shut = () => { if (S.pc) { S.pc.onconnectionstatechange = null; S.pc.close(); S.pc = null; } S.pic = false; S.stat = ''; $('v').srcObject = null; };
    function take(s) {
      if (s.type === 'offer' && (!S.pc || session(s.sdp) !== S.sid)) {   // a new connection, not a repair of this one
        shut(); S.at = S.at || Date.now(); S.sid = session(s.sdp); const pc = S.pc = new RTCPeerConnection(ICE), all = new MediaStream(); $('v').srcObject = all; S.take = talker(pc, (c) => L.send({ t: 'sig', s: c }));
        pc.ontrack = (e) => { all.addTrack(e.track); if (e.track.kind === 'video') { const f = () => { S.pic = !e.track.muted; face(); }; e.track.onmute = e.track.onunmute = f; f(); } loud(); };
        pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') S.at = 0; else S.at = S.at || Date.now(); face(); };
      }
      if (!S.take) return; const pc = S.pc;
      S.take(s, s.type === 'offer' ? async () => { const a = pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio'); if (a) { a.direction = 'sendrecv'; S.line = a.sender; if (S.mic) await a.sender.replaceTrack(out(S.mic).getAudioTracks()[0]); } await pc.setLocalDescription(await pc.createAnswer()); L.send({ t: 'sig', s: { type: 'answer', sdp: pc.localDescription.sdp } }); } : null);
    }
    L = link(S.code, { open: (j) => { if (j.host) { L.stop(); try { sessionStorage.setItem('studio-code', j.code); } catch (e) {} location.replace('/studio'); return; } say(''); state(); }, down: () => say('Reconnecting…'), fail: (t) => { shut(); quiet(); L = null; awake(); show('chat', false); show('feel', false); poll(null); show('bar-g', false); show('v', false); show('empty', true); $('empty-t').textContent = t; tell(t); say(''); S.live = false; show('lead', false); show('over', true); show('again', t !== ENDED[4003]); $(t === ENDED[4003] ? 'home' : 'again').focus(); tags(); news(); },
      msg: (m) => { if (m.t === 'hello') { if (!m.ask) poll(null); if (m.rec && !S.rec) say('The host is recording this session and its chat.'); S.live = m.live; S.rec = m.rec; S.title = m.title; S.ended = false; S.away = false; if (S.at) S.at = Date.now(); } else if (m.t === 'over') { if (m.end) { S.live = false; S.ended = true; S.rec = false; S.at = 0; shut(); quiet(); say(''); poll(null); show('chat', false); show('feel', false); $('past').open = true; L.stop(); } else S.away = true; } else if (m.t === 'rec') { if (m.on && !S.rec) say(S.mic ? 'The host is recording. Your microphone is on and will be heard in the recording.' : 'The host is recording this session and its chat.'); else if (!m.on && S.rec) say('The recording has stopped.'); S.rec = m.on; } else if (m.t === 'title') S.title = m.v; else if (m.t === 'low') { S.hand = false; feel(''); state(); } else if (m.t === 'poll') { poll(m); return; } else if (m.t === 'past') { past(m.list); return; } else if (m.t === 'say' || m.t === 'said') { chat(m); return; } else if (m.t === 'sig') take(m.s); face(); } });
    const quiet = () => { if (S.mic) off(S.mic); S.mic = null; if (S.line) S.line.replaceTrack(null).catch(() => {}); };
    const talk = async (swap) => {
      if (asking) return; if (S.mic && swap !== true) quiet(); else {
        asking = true; try { const me = await clean(await getMic()); if (!L) { asking = false; off(me); quiet(); return; } if (S.mic) off(S.mic); S.mic = me; me.getAudioTracks()[0].onended = () => { if (S.mic === me) { quiet(); say('Your microphone was disconnected.', true); state(); face(); } }; if (S.line) await S.line.replaceTrack(out(S.mic).getAudioTracks()[0]); say(S.rec ? 'Your microphone is on. This session is being recorded.' : ''); } catch (e) { if (swap !== true) S.mic = null; say(micWhy(e), true); } asking = false; mics(S.mic);
      } state(); face(); hear(); };
    $('gmic').onclick = () => talk(); S.talk = talk;
    $('hand').onclick = () => { S.hand = !S.hand; state(); face(); }; $('full').onclick = full;
    awake(); $('leave').onclick = () => { if (L) L.stop(); shut(); quiet(); location.href = '/studio'; };
    setInterval(async () => { if (S.at && L) face(); if (!S.pc || S.pc.connectionState !== 'connected') { S.stat = ''; return; } let v = null, c = null; (await S.pc.getStats()).forEach((x) => { if (x.type === 'inbound-rtp' && x.kind === 'video') v = x; if (x.type === 'candidate-pair' && x.nominated && x.currentRoundTripTime != null) c = x; }); S.stat = v && v.frameWidth ? `Picture ${v.frameWidth} × ${v.frameHeight}${c && c.currentRoundTripTime > .4 ? ', slow connection' : ''}` : ''; tags(); }, 2000); face();
  }

  // ---- start ----
  $('share').onclick = $('change').onclick = share; $('mic').onclick = () => hostMic(); $('cam').onclick = camera; $('draw').onclick = () => take(tool ? '' : 'dot'); $('wide').onclick = full; $('fade').onclick = () => { fades = !fades; draw(); say(fades ? 'New drawings fade after a few seconds.' : 'New drawings stay until you clear them.'); }; $('undo').onclick = () => { undo(); hand(document.activeElement, 'draw'); }; $('clear').onclick = () => { clear(); hand(document.activeElement, 'draw'); }; $('pens').onclick = (e) => { const b = e.target.closest('[data-tool], [data-tint]'); if (!b) return; if (b.dataset.tool) take(b.dataset.tool); else { tint = +b.dataset.tint; draw(); } };
  $('ink').onpointerdown = press; $('ink').onpointermove = trace; $('ink').onpointerup = $('ink').onpointercancel = lift; $('ink').onpointerleave = () => { if (tool === 'dot') soon(() => put({ dot: null })); };
  document.addEventListener('keydown', (e) => { if (!tool || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === 'Escape') { take(''); $('draw').focus({ preventScroll: true }); } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } });
  $('cam-at').value = seat.at; $('cam-big').checked = seat.big; $('cam-at').onchange = $('cam-big').onchange = () => { seat = { at: $('cam-at').value, big: $('cam-big').checked }; try { localStorage.setItem('studio-cam', JSON.stringify(seat)); } catch (e) {} if (C) C.w.postMessage(seat); }; $('rec').onclick = () => (R ? stopRec() : startRec()); $('mark').onclick = mark; $('hint').onchange = hint; $('join').onclick = join; $('go').onclick = () => { if (!L) goLive(); else if (!G.size || confirm('End the session for everyone?')) { bank(); const s = sum && { ...sum, title: $('title').value.trim() }; const n = G.size, told = endLive(); recap(s); if (!told && n) for (const at of ['say', 'sum-say']) say('The session has ended here, but the site cannot be reached, so your guests see it as a lost connection.', true, at); } }; $('again').onclick = () => location.reload();
  $('title').onchange = () => { if (L) L.send({ t: 'title', v: $('title').value }); }; $('copy').onclick = () => navigator.clipboard.writeText($('url').value).then(() => { say('The link is copied.'); $('copy').classList.add('ok'); setTimeout(() => $('copy').classList.remove('ok'), 2000); }, () => { getSelection().selectAllChildren($('url-t')); say('Copy the selected link.'); });
  show('send', !!navigator.share); $('send').onclick = () => navigator.share({ title: $('title').value.trim() || 'Aureum Desk Studio', text: 'Join my live session on Aureum Desk.', url: $('url').value }).catch((e) => { if (e.name !== 'AbortError') say('Sharing did not open. Copy the link instead.', true); });
  $('who').onclick = (e) => { const o = e.target.closest('[data-out]'), l = e.target.closest('[data-low]'); if (o) { const g = G.get(+o.dataset.out); if (g && confirm('Remove ' + g.n + '? They cannot come back until this session ends.') && L) { const id = +o.dataset.out; if (!L.send({ t: 'out', id })) say('The site cannot be reached, so they can come back. Remove them again once you are live.', true); gone(id); draw(); } } if (l) lower(+l.dataset.low); };
  $('dev').onchange = () => { dev = $('dev').value; try { localStorage.setItem('studio-mic', dev); } catch (e) {} if (guest ? guest.mic : mic) (guest ? guest.talk : hostMic)(true); }; if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => mics(guest ? guest.mic : mic));
  $('noise').onchange = () => { if (mic && mic.voice) mic.voice.use($('noise').checked); }; $('pause').onclick = pause; $('pop').onclick = popOut;
  $('ask-f').onsubmit = (e) => { e.preventDefault(); const q = $('ask-q').value.trim(), a = answers($('ask-a').value); if (!q || a.length < 2 || a.length > 4) { say('Write a question and two to four answers, with commas between them.', true); return; } if (!askThem(q, a)) return; $('ask').open = false; $('ask').querySelector('summary').focus({ preventScroll: true }); };
  $('votes').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b && L && !L.send({ t: 'vote', i: +b.dataset.i })) say('The site cannot be reached, so your answer was not sent. Choose again in a moment.', true); }; $('call').onclick = callIt; $('poll-r').onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) tellRight(+b.dataset.r); }; $('poll-x').onclick = () => { if (Q && !Q.done) { closeIt(); $('poll-q').focus({ preventScroll: true }); } else { hid = Q ? seen(Q) : ''; poll(null); if (guest) $('msg').focus({ preventScroll: true }); else $('ask').querySelector('summary').focus({ preventScroll: true }); } };
  $('seg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) view(b.dataset.v); };
  $('q').oninput = () => { const n = list(); tell(n + (n === 1 ? ' recording' : ' recordings')); }; $('chips').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { cat = b.dataset.c; list(); const n = [...$('chips').children].find((x) => x.dataset.c === cat); if (n) n.focus(); } }; $('list').onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) play(b.dataset.id); };
  $('play').addEventListener('timeupdate', watched); $('play').addEventListener('seeked', () => { if (P) P.was = $('play').currentTime; }); $('play').addEventListener('ended', () => { if (P && P.on) for (const c of P.list) if (c.mine != null && !c.told) reveal(c); });
  $('play').addEventListener('play', () => { if (P && P.now) { P.now = null; pracSay('Skipped.'); } });   // played on without an answer
  $('prac-on').onchange = () => { if (!P) return; P.on = $('prac-on').checked; P.now = null; for (const c of P.list) { c.mine = null; c.told = false; } const v = $('play'); if (P.on) { P.was = 0; v.currentTime = 0; pracSay('Press play. The recording stops at each trade, and you answer before you see what happened.'); } else pracSay(''); };
  $('prac-a').onclick = (e) => { const b = e.target.closest('[data-p]'), c = P && P.now; if (!b || !c) return; c.mine = +b.dataset.p; P.now = null; pracSay('You said ' + c.a[c.mine] + '. Watch what happens.'); $('play').focus({ preventScroll: true }); $('play').play().catch(() => {}); };
  $('speed').onchange = () => { $('play').defaultPlaybackRate = $('play').playbackRate = +$('speed').value; }; $('t-a').onclick = () => trim('a'); $('t-b').onclick = () => trim('b'); $('t-undo').onclick = () => trim(''); $('marks').onclick = $('talk').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { $('play').currentTime = +b.dataset.s; $('play').play().catch(() => {}); } }; $('x').onclick = () => { if (!keepOpen()) $('dlg').close(); }; $('dlg').oncancel = (e) => { if (keepOpen()) e.preventDefault(); }; $('dlg').onclose = () => { $('play').pause(); $('play').removeAttribute('src'); $('play').load(); if (url) URL.revokeObjectURL(url); url = null; open = null; P = null; };
  $('save').onclick = async () => { if (!open) return; open.title = $('e-title').value.trim() || open.title; open.cat = catOf($('e-cat').value); open.note = $('e-note').value.trim(); $('marks').querySelectorAll('input').forEach((x) => { const m = open.marks[+x.dataset.i]; if (m) m.t = x.value.trim() || m.t; }); try { await putRec(open); $('dlg').close(); say('Changes saved.', false, 'lib-say'); library(); } catch (e) { say('The change was not saved.', true); } }; $('dl').onclick = () => { const a = document.createElement('a'); a.href = url; a.download = fileName(open); a.click(); };
  $('del').onclick = async () => { const b = $('del'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Delete for good'; say('Press Delete for good to remove it from this device. This cannot be undone.'); return; } const id = open.id; $('dlg').close(); await drop(id).then(() => say('Recording deleted.', false, 'lib-say'), () => say('The recording was not deleted.', true, 'lib-say')); library(); };
  $('form').onsubmit = (e) => { e.preventDefault(); const v = $('msg').value.trim(); if (!v || !L) return; if (!L.send({ t: 'say', v })) { say('The site cannot be reached. Your message is still here; send it again in a moment.', true); return; } $('said').scrollTop = $('said').scrollHeight; $('msg').value = ''; }; document.addEventListener('visibilitychange', () => { awake(); news(); });
  $('new').onclick = async () => { if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); const el = $('said'); el.scrollTop = el.scrollHeight; $('chat').scrollIntoView({ block: 'nearest' }); el.focus({ preventScroll: true }); news(); };
  for (const [el, ev] of [[root, 'scroll'], [root, 'resize'], [$('said'), 'scroll'], [$('col'), 'scroll']]) el.addEventListener(ev, () => { if (unread) news(); }, { passive: true }); for (const ev of ['pointermove', 'pointerdown', 'keydown', 'focusin']) $('pane').addEventListener(ev, moved, { passive: true });
  document.addEventListener('fullscreenchange', () => { $('wide').setAttribute('aria-pressed', !!document.fullscreenElement); name('full', document.fullscreenElement ? 'Exit' : 'Full screen', document.fullscreenElement ? 'Exit full screen' : 'Full screen'); moved(); news(); tags(); });
  addEventListener('beforeunload', (e) => { if (R || (L && !guest)) { e.preventDefault(); e.returnValue = ''; } }); setInterval(tags, 500);
  const code = new URLSearchParams(location.search).get('room'); if (code) watch(code); else { draw(); library(); if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) { $('share').disabled = true; $('empty-t').textContent = 'This device cannot share its screen. Use a computer to go live or record.'; } }
  (root.MX_ME || Promise.resolve(null)).then((me) => { owner = !!me && me.u === 'owner'; if (!code && !owner) $('lead').textContent = 'Then record it. Recordings stay on this device, sorted by category.'; if (code && !me) { show('join', false); show('in', true); $('empty-t').textContent = 'You are invited to a live session. Sign in and you come straight back here.'; $('in').href = '/?signin=studio&room=' + encodeURIComponent(code); let busy = false; const back = async () => { if (busy || document.hidden) return; busy = true; try { const r = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' }), j = await r.json(); if (r.ok && j && j.account) { location.reload(); return; } } catch (e) {} busy = false; }; addEventListener('focus', back); document.addEventListener('visibilitychange', back); } else draw(); });
})(typeof window !== 'undefined' ? window : globalThis);
