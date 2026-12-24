// Charts Pro live room (23 Dec 2026, owner: "Do all"): the owner's chart, watched by signed-in members as it moves, with the owner's voice. One room
// for the whole site. Only the owner sends: what the chart shows (`view`), the pointer (`cur`), and sound (binary frames of 8-bit mu-law, 16 kHz).
// Members only listen: `ear` asks for the sound. The room keeps the last view in memory for people who arrive late, and nothing is stored or
// recorded. Display only: nothing here touches an order, a broker or the desk's own files.
// Pure: `send(peer, msg)` (an object or bytes) and `close(peer, code, why)` are handed in; the Durable Object in worker.mjs wires them. Tests: tests/live-room.test.mjs.
export const MAX = 100, TEXT_MAX = 60000, SOUND_MAX = 2048, VIEW_GAP = 100, CUR_GAP = 60, SOUND_PER_SEC = 16;
const TFS = ['5s', '10s', '15s', '30s', '1m', '2m', '5m', '10m', '15m', '30m', '1h', '2h', '3h', '4h', '6h', '8h', '12h', '1d', '1w', '1M', '1Y'];
const fin = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export function cleanView(v) {
  if (!v || typeof v !== 'object' || !/^[a-z0-9]{2,12}$/.test(v.k) || !(TFS.includes(v.tf) || (typeof v.tf === 'string' && /^[1-9]\d{0,4}[smhdwM]$/.test(v.tf)))) return null; const arr = (a, n) => (Array.isArray(a) ? a.slice(0, n).filter((x) => x && typeof x === 'object' && !Array.isArray(x)) : []);
  return { k: v.k, tf: v.tf, from: fin(v.from), to: fin(v.to), gap: Math.max(-5000, Math.min(5000, fin(v.gap) || 0)), type: /^[a-z]{2,12}$/.test(v.type) ? v.type : 'candle', mk: !!v.mk, ind: arr(v.ind, 8), draws: arr(v.draws, 200) };
}
export class LiveRoom {
  constructor({ send, close, now = () => Date.now() }) { this.send = send; this.close = close; this.now = now; this.peers = new Map(); this.host = null; this.view = null; this.mic = false; this.last = {}; this.sec = [0, 0]; }
  get watching() { let n = 0; for (const p of this.peers.values()) if (!p.h) n++; return n; }
  all(m, only) { for (const [id, p] of this.peers) if (!p.h && (!only || only(p))) this.send(id, m); }
  count() { const n = this.watching; for (const [id, p] of this.peers) this.send(id, p.h ? { t: 'who', n, names: [...new Set([...this.peers.values()].filter((q) => !q.h).map((q) => q.n))].slice(0, 40) } : { t: 'who', n }); }
  join(id, who) {
    if (who.h) { if (this.host != null) { const old = this.host; this.peers.delete(old); this.close(old, 4000, 'opened in another tab'); } this.host = id; this.view = null; this.mic = false; }
    else if (this.watching >= MAX) { this.send(id, { t: 'full' }); this.close(id, 4001, 'full'); return false; }
    this.peers.set(id, { u: who.u, n: String(who.n || who.u).replace(/[\u0000-\u001f<>]/g, '').slice(0, 24), h: !!who.h, ear: false });
    if (who.h) this.send(id, { t: 'on' }); else this.send(id, { t: 'hello', live: this.host != null, view: this.view, mic: this.mic });
    if (who.h) this.all({ t: 'hello', live: true, view: null, mic: false }); this.count(); return true;
  }
  leave(id) { if (!this.peers.delete(id)) return; if (id === this.host) { this.host = null; this.view = null; this.mic = false; this.all({ t: 'over' }); } this.count(); }
  gap(k, ms) { const t = this.now(); if (t - (this.last[k] || 0) < ms) return false; this.last[k] = t; return true; }
  message(id, raw) {
    const p = this.peers.get(id); if (!p) return;
    if (typeof raw !== 'string') { if (id !== this.host || !this.mic || !raw || !(raw.byteLength > 0 && raw.byteLength <= SOUND_MAX)) return; const s = Math.floor(this.now() / 1000); if (this.sec[0] !== s) this.sec = [s, 0]; if (++this.sec[1] > SOUND_PER_SEC) return; this.all(raw, (q) => q.ear); return; }
    if (raw.length > TEXT_MAX) { this.send(id, { t: 'big' }); return; } let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'ear') { p.ear = !!m.on; return; } if (id !== this.host) return;
    if (m.t === 'view') { const v = cleanView(m.v); if (!v || !this.gap('view', VIEW_GAP)) return; this.view = v; this.all({ t: 'view', v }); }
    else if (m.t === 'cur') { if (!this.gap('cur', CUR_GAP)) return; this.all({ t: 'cur', x: fin(m.x), p: fin(m.p) }); }
    else if (m.t === 'mic') { this.mic = !!m.on; this.all({ t: 'mic', on: this.mic }); }
  }
}
