// Studio rooms (23 Dec 2026, owner: a "Go Live" with screen sharing, invited friends or students, and recorded classes). One room a code. The room
// only introduces the browsers to each other: the picture and the sound go straight between the host and each guest (WebRTC), never through here.
// What passes: connection messages (`sig`), between the host and ONE guest, never guest to guest; whether the host is recording (`rec`); a guest's
// raised hand and microphone state; short chat messages, the last 40 kept in memory for people who arrive late. Nothing is stored. Display only: nothing here touches an order, a broker or the desk's own files.
// Pure: `send(id, msg)` and `close(id, code, why)` are handed in; the Durable Object in worker.mjs wires them. Tests: tests/studio.test.mjs.
export const MAX = 6, SAY_MAX = 500, SAY_GAP = 400, SAY_KEEP = 40, TEXT_MAX = 48000, PER_SEC = 60;   // six guests: the host's own connection sends the picture once for each
const text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
// a connection message, field by field: an offer or an answer, or one candidate address
export function cleanSig(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.type === 'offer' || s.type === 'answer') return typeof s.sdp === 'string' && s.sdp.length < 40000 ? { type: s.type, sdp: s.sdp } : null;
  if (typeof s.candidate !== 'string' || s.candidate.length > 1000) return null;
  return { candidate: s.candidate, sdpMid: s.sdpMid == null ? null : text(s.sdpMid, 32), sdpMLineIndex: Number.isInteger(s.sdpMLineIndex) ? s.sdpMLineIndex : null };
}
export class StudioRoom {
  constructor({ send, close, now = () => Date.now() }) { this.send = send; this.close = close; this.now = now; this.peers = new Map(); this.host = null; this.rec = false; this.title = ''; this.out = new Set(); this.said = []; }
  get guests() { return [...this.peers].filter(([id]) => id !== this.host); }
  toGuests(m) { for (const [id] of this.guests) this.send(id, m); }
  hello(id) { this.send(id, { t: 'hello', live: this.host != null, rec: this.rec, title: this.title, n: this.guests.length }); if (this.said.length) this.send(id, { t: 'said', list: this.said }); }
  card(id, p) { return { id, n: p.n, hand: p.hand, mic: p.mic }; }
  count() { this.toGuests({ t: 'who', n: this.guests.length }); }
  join(id, who) {
    if (who.h) { if (this.host != null) { const old = this.host; this.peers.delete(old); this.close(old, 4000, 'opened in another tab'); } this.host = id; this.rec = false; }
    else {
      if (this.out.has(who.u)) { this.close(id, 4003, 'removed'); return false; }   // removed by the host: the link does not let them back in
      // the same member again (a reload, a second tab): the newer one stays, so a lost connection never holds a seat
      for (const [old, p] of this.guests) if (p.u === who.u) { this.peers.delete(old); this.close(old, 4000, 'opened in another tab'); if (this.host != null) this.send(this.host, { t: 'gone', id: old }); }
      if (this.guests.length >= MAX) { this.close(id, 4001, 'full'); return false; }
    }
    const p = { u: who.u, n: text(who.n || who.u, 24), hand: false, mic: false, sec: 0, k: 0 }; this.peers.set(id, p);
    if (who.h) { this.send(id, { t: 'on', max: MAX, guests: this.guests.map(([g, q]) => this.card(g, q)) }); if (this.said.length) this.send(id, { t: 'said', list: this.said }); for (const [g] of this.guests) this.hello(g); }
    else { this.hello(id); if (this.host != null) this.send(this.host, { t: 'guest', ...this.card(id, p) }); }
    this.count(); return true;
  }
  leave(id) {
    if (!this.peers.delete(id)) return;
    if (id === this.host) { this.host = null; this.rec = false; this.toGuests({ t: 'over' }); } else if (this.host != null) this.send(this.host, { t: 'gone', id });
    this.count();
  }
  message(id, raw) {
    const p = this.peers.get(id); if (!p || typeof raw !== 'string' || raw.length > TEXT_MAX) return;
    const s = Math.floor(this.now() / 1000); if (p.sec !== s) { p.sec = s; p.k = 0; } if (++p.k > PER_SEC * (id === this.host ? MAX : 1)) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'sig') {
      const v = cleanSig(m.s); if (!v) return;
      if (id === this.host) { if (m.to !== id && this.peers.has(m.to)) this.send(m.to, { t: 'sig', s: v }); } else if (this.host != null) this.send(this.host, { t: 'sig', from: id, s: v });
      return;
    }
    if (m.t === 'say') {
      const v = String(m.v == null ? '' : m.v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, SAY_MAX), t = this.now(); if (!v || t - (p.at || 0) < SAY_GAP) return; p.at = t;
      const line = { n: p.n, v, h: id === this.host }; this.said.push(line); if (this.said.length > SAY_KEEP) this.said.shift(); for (const [q] of this.peers) this.send(q, { t: 'say', ...line }); return;
    }
    if (id === this.host) {
      if (m.t === 'rec') { this.rec = !!m.on; this.toGuests({ t: 'rec', on: this.rec }); }
      else if (m.t === 'bye') { this.rec = false; this.said = []; this.out.clear(); this.toGuests({ t: 'over', end: true }); }   // ended on purpose, not a lost connection
      else if (m.t === 'title') { this.title = text(m.v, 80); this.toGuests({ t: 'title', v: this.title }); }
      else if (m.t === 'out' && m.id !== id && this.peers.has(m.id)) { this.out.add(this.peers.get(m.id).u); this.peers.delete(m.id); this.close(m.id, 4003, 'removed'); this.send(id, { t: 'gone', id: m.id }); this.count(); }
      else if (m.t === 'low' && m.id !== id && this.peers.has(m.id)) { this.peers.get(m.id).hand = false; this.send(m.id, { t: 'low' }); }
      return;
    }
    if (m.t === 'me') { p.hand = !!m.hand; p.mic = !!m.mic; if (this.host != null) this.send(this.host, { t: 'state', ...this.card(id, p) }); }
  }
}
