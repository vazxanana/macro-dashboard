// Studio rooms (23 Dec 2026, owner: a "Go Live" with screen sharing, invited friends or students, and recorded classes). One room a code. The room
// only introduces the browsers to each other: the picture and the sound go straight between the host and each guest (WebRTC), never through here.
// What passes: connection messages (`sig`), between the host and ONE guest, never guest to guest; whether the host is recording (`rec`); a guest's
// raised hand and microphone state; short chat messages, the last 40 kept in memory for people who arrive late. Only the people the host let in, and the accounts
// (or, without an account, the browser's number and a mark of the network) the host removed are stored (`keep`), until the session ends or a day has passed, so a deploy does not let them back in. Display only: nothing here touches an order, a broker or the desk's own files.
// The door (24 Dec 2026): unless the host opened it (`door` off), a guest waits (`wait`) and sees nothing of the class, neither its name nor its chat, until the host
// lets them in. Whoever was let in comes back by themselves after a reload, until the session ends; that too is stored, so a deploy sends nobody back to the door.
// Pure: `send(id, msg)`, `close(id, code, why)` and `keep(accounts)` are handed in; the Durable Object in worker.mjs wires them. Tests: tests/studio.test.mjs.
export const MAX = 6, SAY_MAX = 500, SAY_GAP = 400, SAY_KEEP = 40, TEXT_MAX = 48000, PER_SEC = 60, JOINS = 20, WAIT = 20, WAIT_NET = 8, STALE = 2 * 3600e3;   // six guests: the host's own connection sends the picture once for each
const text = (v, n) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
// words the host typed for the class (title, question, answers): as typed, "gold > 4,000" included; the page writes them as text, never as markup
const plain = (v, n) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
// a connection message, field by field: an offer or an answer, or one candidate address
export function cleanSig(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.type === 'offer' || s.type === 'answer') return typeof s.sdp === 'string' && s.sdp.length < 40000 ? { type: s.type, sdp: s.sdp } : null;
  if (typeof s.candidate !== 'string' || s.candidate.length > 1000) return null;
  return { candidate: s.candidate, sdpMid: s.sdpMid == null ? null : text(s.sdpMid, 32), sdpMLineIndex: Number.isInteger(s.sdpMLineIndex) ? s.sdpMLineIndex : null };
}
export class StudioRoom {
  constructor({ send, close, keep = () => {}, out = [], now = () => Date.now() }) { this.send = send; this.close = close; this.keep = keep; this.now = now; this.peers = new Map(); this.host = null; this.rec = false; this.title = ''; this.out = new Set(out.filter((u) => !u.startsWith('in:'))); this.in = new Set(out.filter((u) => u.startsWith('in:')).map((u) => u.slice(3))); this.wait = new Map(); this.door = null; this.left = 0; this.said = []; this.use = new Map(); this.poll = null; this.calls = []; this.qs = []; this.qn = 0; }
  save() { this.keep([...this.out, ...[...this.in].map((u) => 'in:' + u)]); }
  knocks() { return [...this.wait].map(([id, w]) => ({ id, n: w.p.n, ...(w.p.x ? { free: 1 } : {}) })); }
  // the questions of the class: only the host is told who asked. Three open ones a guest, fifty in all; the last ten answered stay to be read
  qsFor(p) { return this.qs.map((q) => ({ k: q.k, v: q.v, c: q.by.size, ...(q.done ? { done: 1 } : {}), ...(p.h ? { n: q.n } : { own: q.u === p.u, mine: q.by.has(p.u) }) })); }
  asked() { for (const [id, p] of this.peers) this.send(id, { t: 'qs', list: this.qsFor(p) }); }
  // the host lets one waiting guest in; when six are inside they go on waiting
  let(id) { const w = this.wait.get(id); if (!w || this.guests.length >= MAX) return false; this.wait.delete(id); if (this.door !== false) { this.in.add(w.p.u); if (this.in.size > 200) this.in.delete(this.in.values().next().value); this.save(); } this.seat(id, w.p); return true; }
  // null: not said yet, so everybody waits. Open: those who wait come in, as far as there is room. Closed again: those inside stay
  setDoor(on) { if (this.door === on) return; this.door = on; if (on) { let n = 0; for (const [, p] of this.guests) if (!this.in.has(p.u)) { this.in.add(p.u); n++; } if (n) this.save(); } else for (const id of [...this.wait.keys()]) if (!this.let(id)) { this.wait.delete(id); this.close(id, 4001, 'full'); if (this.host != null) this.send(this.host, { t: 'gone', id }); } }
  // the end: nothing of this class is left for the next one, which has the same link
  end() { this.rec = false; this.title = ''; this.said = []; this.poll = null; this.calls = []; this.qs = []; this.door = null; const any = this.out.size || this.in.size; this.out.clear(); this.in.clear(); if (any) this.keep([]); this.toGuests({ t: 'over', end: true }); for (const id of this.wait.keys()) this.send(id, { t: 'over', end: true }); }
  // a question to the class (`poll`): each guest answers once and may change it. The counts go to the host as they come, to the guests only when it is closed, so nobody follows the others; who chose what is never sent.
  // the host may say later which answer was right (`right`: the chart has moved on). Each guest is told their own score of the session and nobody else's; `calls`: the questions that have a right answer.
  score(u) { const c = this.calls.filter((q) => q.by.has(u)); return { ok: c.filter((q) => q.by.get(u) === q.right).length, of: c.length }; }
  // the trades called so far, for a guest who came late and for everyone at the end: what was right, and the reader's own answer only
  past(u) { return { t: 'past', list: this.calls.map((q) => ({ q: q.q, a: q.a[q.right], mine: q.by.has(u) ? q.a[q.by.get(u)] : null })) }; }
  tally() { const p = this.poll, n = p.a.map(() => 0); for (const i of p.by.values()) n[i]++; return n; }
  pollFor(p) { const q = this.poll, all = p.h || q.done; return { t: 'poll', q: q.q, a: q.a, done: q.done, mine: q.by.has(p.u) ? q.by.get(p.u) : null, n: all ? this.tally() : null, ...(p.h ? { k: q.k } : {}), ...(q.right != null ? { right: q.right, ...(p.h ? {} : { score: this.score(p.u) }) } : {}) }; }
  polled() { for (const [id, p] of this.peers) this.send(id, this.pollFor(p)); }
  // what one member has used, whatever connection it came through: a new connection does not start again from nothing
  used(u) { let c = this.use.get(u); if (!c) this.use.set(u, c = { sec: 0, k: 0, at: 0, min: 0, joins: 0 }); return c; }
  get guests() { return [...this.peers].filter(([id]) => id !== this.host); }
  toGuests(m) { for (const [id] of this.guests) this.send(id, m); }
  hello(id) { this.send(id, { t: 'hello', live: this.host != null, rec: this.rec, title: this.title, n: this.guests.length, ask: !!this.poll }); if (this.said.length) this.send(id, { t: 'said', list: this.said }); }
  card(id, p) { return { id, n: p.n, hand: p.hand, mic: p.mic, feel: p.feel, ...(p.x ? { free: 1 } : {}) }; }   // feel: 'lost' or 'ok', told to the host alone
  count() { this.toGuests({ t: 'who', n: this.guests.length }); }
  join(id, who) {
    const c = this.used(who.u), min = Math.floor(this.now() / 60000);
    if (who.h) { if (this.host == null && this.left && this.now() - this.left > STALE) this.end(); if (this.host != null) { const old = this.host; this.peers.delete(old); this.close(old, 4000, 'opened in another tab'); } this.host = id; this.rec = false; }
    else {
      const net = who.x ? 'net:' + who.x : ''; if (this.out.has(who.u) || (net && this.out.has(net))) { this.close(id, 4003, 'removed'); return false; }   // removed by the host: the link does not let them back in
      if (c.min !== min) { c.min = min; c.joins = 0; } if (++c.joins > JOINS) { this.close(id, 4008, 'too many tries'); return false; }   // a ticket opens any number of connections while it lives, and the host's browser answers each
      // without an account a new number costs nothing, so the network is counted too
      if (net) { const w = this.used(net); if (w.min !== min) { w.min = min; w.joins = 0; } if (++w.joins > JOINS * 2) { this.close(id, 4008, 'too many tries'); return false; } }
      // the same member again (a reload, a second tab): the newer one stays, so a lost connection never holds a seat
      for (const [old, w] of [...this.wait]) if (w.p.u === who.u) { this.wait.delete(old); this.close(old, 4000, 'opened in another tab'); if (this.host != null) this.send(this.host, { t: 'gone', id: old }); }
      for (const [old, p] of this.guests) if (p.u === who.u) { this.peers.delete(old); this.close(old, 4000, 'opened in another tab'); if (this.host != null) this.send(this.host, { t: 'gone', id: old }); }
      if (this.door !== false && !this.in.has(who.u)) {
        const p = this.person(who, c); if (this.wait.size >= WAIT || (net && [...this.wait.values()].filter((w) => w.p.x === who.x).length >= WAIT_NET)) { this.close(id, 4006, 'too many waiting'); return false; }
        this.wait.set(id, { p }); this.send(id, { t: 'wait', live: this.host != null }); if (this.host != null) this.send(this.host, { t: 'knock', id, n: p.n, ...(p.x ? { free: 1 } : {}) }); return true;
      }
      if (this.guests.length >= MAX) { this.close(id, 4001, 'full'); return false; }
    }
    this.seat(id, this.person(who, c)); return true;
  }
  person(who, c) { return { u: who.u, x: who.x || '', n: text(who.n || who.u, 24), h: !!who.h, hand: false, mic: false, feel: '', c }; }
  seat(id, p) {
    this.peers.set(id, p);
    if (p.h) { for (const w of this.wait.keys()) this.send(w, { t: 'wait', live: true }); this.send(id, { t: 'on', wait: this.knocks(), max: MAX, ask: !!this.poll, guests: this.guests.map(([g, q]) => this.card(g, q)) }); if (this.said.length) this.send(id, { t: 'said', list: this.said }); for (const [g] of this.guests) this.hello(g); }
    else { this.hello(id); if (this.host != null) this.send(this.host, { t: 'guest', ...this.card(id, p) }); }
    if (!p.h && this.calls.length) this.send(id, this.past(p.u)); if (this.poll) this.send(id, this.pollFor(p)); this.send(id, { t: 'qs', old: 1, list: this.qsFor(p) });
    this.count();
  }
  leave(id) {
    if (this.wait.delete(id)) { if (this.host != null) this.send(this.host, { t: 'gone', id }); return; }
    if (!this.peers.delete(id)) return;
    if (id === this.host) { this.host = null; this.left = this.now(); this.rec = false; this.toGuests({ t: 'over' }); for (const w of this.wait.keys()) this.send(w, { t: 'wait', live: false }); } else if (this.host != null) this.send(this.host, { t: 'gone', id });
    this.count();
  }
  message(id, raw) {
    const p = this.peers.get(id); if (!p || typeof raw !== 'string') return;
    const c = p.c, s = Math.floor(this.now() / 1000); if (c.sec !== s) { c.sec = s; c.k = 0; } c.k += 1 + Math.floor(raw.length / 1000); if (c.k > PER_SEC * (id === this.host ? MAX : 1) || raw.length > TEXT_MAX) return;   // each 1,000 characters count as one more
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'sig') {
      const v = cleanSig(m.s); if (!v) return;
      if (id === this.host) { if (m.to !== id && this.peers.has(m.to)) this.send(m.to, { t: 'sig', s: v }); } else if (this.host != null) this.send(this.host, { t: 'sig', from: id, s: v });
      return;
    }
    if (m.t === 'say') {
      const v = (typeof m.v === 'string' ? m.v : '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, SAY_MAX), t = this.now(); if (!v || t - c.at < SAY_GAP) return; c.at = t;
      const line = { n: p.n, v, h: id === this.host }; this.said.push(line); if (this.said.length > SAY_KEEP) this.said.shift(); for (const [q] of this.peers) this.send(q, { t: 'say', ...line }); return;
    }
    if (id === this.host) {
      if (m.t === 'rec') { this.rec = !!m.on; this.toGuests({ t: 'rec', on: this.rec }); }
      else if (m.t === 'bye') this.end();   // ended on purpose, not a lost connection
      else if (m.t === 'qdone') { const q = this.qs.find((x) => x.k === m.k && !x.done); if (q) { q.done = true; const old = this.qs.filter((x) => x.done); if (old.length > 10) this.qs.splice(this.qs.indexOf(old[0]), 1); this.asked(); } }
      else if (m.t === 'door') this.setDoor(!!m.on);
      else if (m.t === 'let') { for (const w of m.all ? [...this.wait.keys()] : [m.id]) if (!this.let(w)) break; }
      else if (m.t === 'no' && this.wait.has(m.id)) { this.out.add(this.wait.get(m.id).p.u); this.save(); this.wait.delete(m.id); this.close(m.id, 4005, 'not let in'); this.send(id, { t: 'gone', id: m.id }); }
      else if (m.t === 'hush' && m.id !== id && this.peers.has(m.id)) this.send(m.id, { t: 'hush' });
      else if (m.t === 'title') { if (this.door == null) this.setDoor(false);   /* a host's page from before the door says nothing about it */ this.title = plain(m.v, 80); this.toGuests({ t: 'title', v: this.title }); }
      else if (m.t === 'out' && m.id !== id && this.peers.has(m.id)) { const w = this.peers.get(m.id); this.out.add(w.u); if (w.x) this.out.add('net:' + w.x); this.in.delete(w.u); this.save(); this.peers.delete(m.id); this.close(m.id, 4003, 'removed'); this.send(id, { t: 'gone', id: m.id }); this.count(); }
      else if (m.t === 'ask') { const a = (Array.isArray(m.a) ? m.a : []).slice(0, 4).map((v) => plain(v, 40).trim()).filter(Boolean), q = plain(m.q, 120).trim(); if (q && a.length > 1) { this.poll = { q, a, by: new Map(), done: false, k: this.now() }; this.polled(); } }
      else if (m.t === 'asked' && this.poll && !this.poll.done) { this.poll.done = true; this.polled(); }
      else if (m.t === 'right' && this.poll && Number.isInteger(m.i) && m.i >= 0 && m.i < this.poll.a.length) { const q = this.poll; q.done = true; q.right = m.i; if (!this.calls.includes(q)) { this.calls.push(q); if (this.calls.length > 200) this.calls.shift(); } this.polled(); for (const [g, w] of this.guests) this.send(g, this.past(w.u)); }
      else if (m.t === 'low' && m.id !== id && this.peers.has(m.id)) { Object.assign(this.peers.get(m.id), { hand: false, feel: '' }); this.send(m.id, { t: 'low' }); }
      return;
    }
    if (m.t === 'qask' || m.t === 'qup') {
      const t = this.now(); if (t - (c.q || 0) < 150) return; const mine = (q) => q.u === p.u && !q.done;
      if (m.t === 'qup') { const q = this.qs.find((x) => x.k === m.k); if (!q || q.done || q.u === p.u) return; if (!q.by.delete(p.u)) q.by.add(p.u); }
      else { const v = plain(m.v, 200).trim(); if (!v || this.qs.filter(mine).length >= 3 || this.qs.filter((q) => !q.done).length >= 50) return; this.qs.push({ k: ++this.qn, u: p.u, n: p.n, v, by: new Set(), done: false }); }
      c.q = t; this.asked(); return;
    }
    if (m.t === 'vote') { const q = this.poll; if (q && !q.done && Number.isInteger(m.i) && m.i >= 0 && m.i < q.a.length) { q.by.set(p.u, m.i); this.send(id, this.pollFor(p)); if (this.host != null) this.send(this.host, this.pollFor(this.peers.get(this.host))); } return; }
    if (m.t === 'me') { p.hand = !!m.hand; p.mic = !!m.mic; p.feel = m.feel === 'lost' || m.feel === 'ok' ? m.feel : ''; if (this.host != null) this.send(this.host, { t: 'state', ...this.card(id, p) }); }
  }
}
