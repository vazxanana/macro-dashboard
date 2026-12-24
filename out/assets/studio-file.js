// A recording as the browser makes it (WebM) has no length and no index: other players show no time and cannot jump. index() reads each part as it is
// recorded and notes where a picture that stands on its own begins; whole() puts the length and that list in front of the untouched parts. Nothing is encoded again.
(() => {
  'use strict';
  const vint = (b, i, keep) => { if (i >= b.length || !b[i]) return null; let l = 1, m = 128; while (!(b[i] & m)) { m >>= 1; l++; } if (i + l > b.length) return null; let v = keep ? b[i] : b[i] & (m - 1), open = (b[i] & (m - 1)) === m - 1; for (let j = 1; j < l; j++) { v = v * 256 + b[i + j]; open = open && b[i + j] === 255; } return { v, l, open }; };
  const uint = (b, i, n) => { let v = 0; for (let j = 0; j < n; j++) v = v * 256 + b[i + j]; return v; };
  const each = (b, i, end, f) => { while (i < end) { const d = vint(b, i, true), z = d && vint(b, i + d.l); if (!z) return; const at = i + d.l + z.l; f(d.v, at, z.v, i); i = at + z.v; } };
  const SEGMENT = 0x18538067, CLUSTER = 0x1F43B675, INFO = 0x1549A966, TRACKS = 0x1654AE6B;
  // x is kept with the recording: at = [place, time (ms), place, time, ...], c = [place, its time, where its time ends, ...] of every stretch, head = bytes before the first, ms = the last moment seen
  const index = () => {
    const x = { at: [], c: [], head: 0, ms: 0 }; let rest = new Uint8Array(0), base = 0, video = 1, place = 0, start = 0, first = false;
    const block = (b, i, key) => { const n = vint(b, i), t = start + ((uint(b, i + n.l, 2) << 16) >> 16); if (t > x.ms) x.ms = t; if (n.v !== video || !first) return; first = false; if (key(b[i + n.l + 2])) x.at.push(place, t); };
    return { x, add(part) {
      const b = new Uint8Array(rest.length + part.length); b.set(rest); b.set(part, rest.length); let i = 0;
      while (i < b.length) {
        const d = vint(b, i, true), z = d && vint(b, i + d.l); if (!z) { if (b.length - i > 12) throw Error('not a recording'); break; } const at = i + d.l + z.l;
        if (d.v === SEGMENT) { i = at; continue; }
        if (d.v === CLUSTER) { place = base + i; first = true; if (!x.head) x.head = place; i = at; continue; }
        if (z.open) throw Error('not a recording'); if (at + z.v > b.length) break;
        if (d.v === TRACKS) each(b, at, at + z.v, (id, p, n) => { if (id !== 0xAE) return; let no = 0, kind = 0; each(b, p, p + n, (k, q, m) => { if (k === 0xD7) no = uint(b, q, m); if (k === 0x83) kind = uint(b, q, m); }); if (kind === 1) video = no; });
        else if (d.v === 0xE7) { start = uint(b, at, z.v); x.c.push(place, start, base + at + z.v); }
        else if (d.v === 0xA3) block(b, at, (flags) => flags & 128);
        else if (d.v === 0xA0) { let p = 0, ref = false; each(b, at, at + z.v, (id, q) => { if (id === 0xA1) p = q; if (id === 0xFB) ref = true; }); if (p) block(b, p, () => !ref); }
        i = at + z.v;
      }
      rest = b.slice(i); base += i;
    } };
  };
  const size8 = (n) => { const o = new Uint8Array(8); for (let j = 7; j > 0; j--) { o[j] = n % 256; n = Math.floor(n / 256); } o[0] = 1; return o; }, num = (n, l) => { const o = new Uint8Array(l); for (let j = l - 1; j >= 0; j--) { o[j] = n % 256; n = Math.floor(n / 256); } return o; };
  const join = (a) => { const o = new Uint8Array(a.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of a) { o.set(p, i); i += p.length; } return o; }, el = (id, ...body) => { const c = join(body); return join([num(id, id > 0xFFFFFF ? 4 : id > 0xFFFF ? 3 : id > 0xFF ? 2 : 1), size8(c.length), c]); };
  // the start of the finished file, to stand in front of everything after x.head
  const front = (old, x) => {
    let ebml = null, info = null, tracks = null; const seg = (i, end) => each(old, i, end, (id, p, n, from) => { if (id === INFO) info = old.slice(p, p + n); if (id === TRACKS) tracks = old.slice(from, p + n); });
    const d = vint(old, 0, true), z = vint(old, d.l), s = d.l + z.l + z.v; ebml = old.slice(0, s); const sd = vint(old, s, true), sz = vint(old, s + sd.l); if (sd.v !== SEGMENT) throw Error('not a recording'); seg(s + sd.l + sz.l, old.length); if (!info || !tracks || !x.at.length) throw Error('not a recording');
    const keep = []; each(info, 0, info.length, (id, p, n, from) => { if (id !== 0x4489) keep.push(info.slice(from, p + n)); }); const f = new Uint8Array(8); new DataView(f.buffer).setFloat64(0, x.ms + 33);
    let video = 1; each(tracks, 4 + vint(tracks, 4).l, tracks.length, (id, p, n) => { let no = 0, kind = 0; each(tracks, p, p + n, (k, q, m) => { if (k === 0xD7) no = uint(tracks, q, m); if (k === 0x83) kind = uint(tracks, q, m); }); if (kind === 1) video = no; });
    const a = el(INFO, ...keep, el(0x4489, f)), cues = (shift) => { const c = []; for (let i = 0; i < x.at.length; i += 2) c.push(el(0xBB, el(0xB3, num(x.at[i + 1], 6)), el(0xB7, el(0xF7, num(video, 1)), el(0xF1, num(x.at[i] - x.head + shift, 7))))); return el(0x1C53BB6B, ...c); };
    const shift = a.length + tracks.length + cues(0).length; return join([ebml, num(SEGMENT, 4), Uint8Array.of(1, 255, 255, 255, 255, 255, 255, 255), a, tracks, cues(shift)]);
  };
  const whole = async (blob, x) => { if (!x || !x.at.length) return blob; try { return new Blob([front(new Uint8Array(await blob.slice(0, x.head).arrayBuffer()), x), blob.slice(x.head)], { type: blob.type }); } catch (e) { return blob; } };
  // from a to b (ms) of the recording: whole stretches, so it starts at the last picture before a that stands on its own (3 s at most). Only their times are written anew.
  const cut = async (blob, x, a, b) => {
    const c = x.c, own = new Set(x.at.filter((v, i) => !(i % 2))), last = c.length / 3; let i = -1, j = last; for (let k = 0; k < last; k++) { if (own.has(c[k * 3]) && (i < 0 || c[k * 3 + 1] <= a)) i = k; if (j === last && c[k * 3 + 1] >= b) j = k; }
    if (i < 0 || j <= i) return null; const from = c[i * 3 + 1], y = { at: [], head: x.head, ms: (j < last ? c[j * 3 + 1] - 33 : x.ms) - from }, bits = []; let pos = x.head;
    for (let k = i; k < j; k++) { const end = k + 1 < last ? c[k * 3 + 3] : blob.size, t = c[k * 3 + 1] - from; if (own.has(c[k * 3])) y.at.push(pos, t + x.at[x.at.indexOf(c[k * 3]) + 1] - c[k * 3 + 1]); bits.push(join([num(CLUSTER, 4), Uint8Array.of(1, 255, 255, 255, 255, 255, 255, 255), Uint8Array.of(0xE7, 0x88), num(t, 8)]), blob.slice(c[k * 3 + 2], end)); pos += 22 + end - c[k * 3 + 2]; }
    return { blob: new Blob([front(new Uint8Array(await blob.slice(0, x.head).arrayBuffer()), y), ...bits], { type: blob.type }), from, ms: y.ms + 33 };
  };
  // a few lines of data at the end of a video, in a box every player skips (Void in WebM, uuid in MP4): the file plays anywhere, and Studio finds the trades in it. Read from the end: the length, then the mark
  const MARK = 'AUREUMv1', LIMIT = 1e6;
  const tag = (blob, data) => { const d = new TextEncoder().encode(JSON.stringify(data) + '0000' + MARK), n = d.length, v = new DataView(d.buffer); v.setUint32(n - 12, n - 12); let h; if (/mp4/.test(blob.type)) { h = new Uint8Array(24); new DataView(h.buffer).setUint32(0, n + 24); h.set(new TextEncoder().encode('uuidaureum-practice1'), 4); } else { h = new Uint8Array(9); h[0] = 0xEC; h[1] = 1; new DataView(h.buffer).setUint32(5, n); } return new Blob([blob, h, d], { type: blob.type }); };
  const untag = async (blob) => { try { if (blob.size < 64) return { blob, data: null }; const end = new Uint8Array(await blob.slice(-12).arrayBuffer()), n = new DataView(end.buffer).getUint32(0); if (new TextDecoder().decode(end.slice(4)) !== MARK || n > LIMIT || n + 36 > blob.size) return { blob, data: null }; const mp4 = /mp4/.test(blob.type); return { data: JSON.parse(await blob.slice(blob.size - 12 - n, blob.size - 12).text()), blob: blob.slice(0, blob.size - 12 - n - (mp4 ? 24 : 9), blob.type) }; } catch (e) { return { blob, data: null }; } };
  const API = { index, whole, cut, tag, untag }; if (typeof module === 'object' && module.exports) module.exports = API; else window.StudioFile = API;
})();
