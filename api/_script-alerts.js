// A script's own alerts with the page closed (25 Dec 2026, owner: "Keep improving Pine"). The member switches it on for one script, market and timeframe in
// the Alerts panel of X Charts, which says that the site then keeps a private copy of the script. The one-minute timer (api/push.js `runScripts`) works the script out
// after a candle has closed, with the same engine as the chart, and sends what is new to that member's own devices. Nothing is ordered: orders are only told.
// Limits: MAX scripts a member, RUNS a minute for the whole site, BARS candles, WORK steps (the engine counts steps: a Worker's clock stands still while it
// works). A script that fails or breaks off TRIES times in a row is switched off, and its member is told.
'use strict';
const crypto = require('node:crypto');
const C = require('../assets/cp-core.js'), R = require('../assets/cp-rules.js'), A = require('../assets/cp-script-alerts.js');
const M = require('../assets/ms-script.js'), H = require('../assets/astraea-htf.js');
const MAX = 5, RUNS = 8, BARS = 1500, WORK = 2e7, TRIES = 5, CODE = 80000, LIBS = 400000, CHOICES = 12;
const TABLE = 'CREATE TABLE IF NOT EXISTS push_scripts (id TEXT PRIMARY KEY, u TEXT NOT NULL, r TEXT NOT NULL, at INTEGER NOT NULL, c INTEGER NOT NULL, live INTEGER NOT NULL DEFAULT 1, tries INTEGER NOT NULL DEFAULT 0, fired INTEGER NOT NULL DEFAULT 0, said TEXT NOT NULL DEFAULT \'\', err TEXT NOT NULL DEFAULT \'\')';
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 32), str = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;
const rows = async (q) => ((await q.all()) || {}).results || [];
const tfsOf = (k) => R.tfsOf(k).filter((t) => R.SEC[t] >= 300);
const plain = (v) => typeof v === 'string' ? v.length <= 4000 : typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));
// what may be kept; null when anything in it cannot be read
function clean(b) {
  if (!b || typeof b !== 'object' || !str(b.s, 90) || !str(b.k, 12) || !Object.hasOwn(C.BY, b.k) || !tfsOf(b.k).includes(b.tf) || !str(b.code, CODE) || !str(b.h, 24)) return null;
  if (!Array.isArray(b.w) || !b.w.length || b.w.length > CHOICES || !b.w.every((w) => str(w, 90))) return null;
  const inputs = {}, libs = {}; let size = 0;
  for (const [k, v] of Object.entries(b.inputs && typeof b.inputs === 'object' ? b.inputs : {})) { if (k.length > 80 || !plain(v) || k === '__proto__') return null; inputs[k] = v; } if (JSON.stringify(inputs).length > 20000) return null;
  for (const [k, v] of Object.entries(b.libs && typeof b.libs === 'object' ? b.libs : {})) { if (!/^[\w-]+\/\w+\/\d+$/.test(k) || typeof v !== 'string' || (size += v.length) > LIBS) return null; libs[k] = v; } if (Object.keys(libs).length > 40) return null;
  const num = (v) => (+v > 0 && +v < 1e9 ? +v : undefined);
  return { s: b.s, name: String(b.name || 'My script').replace(/\s+/g, ' ').slice(0, 60), k: b.k, tf: b.tf, w: [...new Set(b.w)], h: b.h, code: b.code, inputs, libs, tick: num(b.tick), point: num(b.point) };
}
const idOf = (u, r) => sha([u, 'script', r.s, r.k, r.tf].join('\0'));
// the member's list, without the code
const list = async (db, u) => (await rows(db.prepare('SELECT id,r,live,fired,said,err FROM push_scripts WHERE u=? ORDER BY at DESC, id').bind(u))).map((x) => { const r = JSON.parse(x.r); return { id: x.id, s: r.s, name: r.name, k: r.k, tf: r.tf, w: r.w, h: r.h, on: !!x.live, fired: x.fired, said: x.said, err: x.err }; });
async function put(db, u, b, now) {
  const r = clean(b); if (!r) return { code: 400, error: 'This script cannot be watched by the site: it is too long, or its timeframe is under 5 minutes.' };
  const id = idOf(u, r), n = await db.prepare('SELECT count(*) n FROM push_scripts WHERE u=? AND id<>?').bind(u, id).first(); if (n && n.n >= MAX) return { code: 409, error: `The site watches ${MAX} scripts at most: remove one first.` };
  await db.prepare('INSERT INTO push_scripts(id,u,r,at,c) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET r=excluded.r,live=1,tries=0,err=\'\',c=CASE WHEN push_scripts.live=1 THEN push_scripts.c ELSE excluded.c END').bind(id, u, JSON.stringify(r), now, Math.floor(now / 1000)).run();
  return { code: 200 };
}
// the script on these candles, the forming one included (an order filled at its open is told then). Conditions and alert() are read on finished candles only
async function work(r, bars, since, now, load) {
  const sec = R.SEC[r.tf], sc = { lang: 'pine', code: r.code }, o = { market: r.k, mintick: r.tick, pointValue: r.point, indicatorDisplayDecimals: C.BY[r.k].dec, librarySources: r.libs, ...(Object.keys(r.inputs).length ? { inputs: r.inputs } : {}) };
  const asked = H.openRequirements(r.code, bars, M, sec, o), frames = (sym) => Object.fromEntries(C.TFS.filter((x) => x.sec && x.sec >= 60 && x.sec <= 604800 && C.tfOk(sym === 'self' ? r.k : sym, x.id)).map((x) => [x.id, x.sec])), all = {}; for (const q of asked) Object.assign(all, frames(q.symbol));
  const got = asked.length ? await H.loadRequests(asked, bars, sec, all, (sym, id, fs, from, to) => load(sym === 'self' ? r.k : sym, id, fs, from, to), 5000, r.k) : {};
  const q = C.runChartStrategy(M, H, sc, bars, sec, { open: true, rows: got, budget: WORK, ...o }), a = A.of(q, r.code), P = H.syminfoOf(r.k), ctx = { now: now / 1000, ticker: P.ticker, exchange: P.prefix || '', interval: C.TF[r.tf].l }, out = [];
  for (const w of r.w) for (const e of A.events(w, a, bars, sec, ctx).filter((e) => (w === A.ORD ? e.t >= since : e.t + sec > since && e.t + sec <= now / 1000)).slice(-3)) out.push({ ...e, w });
  return out;
}
// io.bars as in api/push.js. `due(tf, c, now)` says when to look. Gives the messages to send: { id, kind, to, msg }
async function run(db, io, now, { due, nameOf }) {
  const L = (await rows(db.prepare('SELECT id,u,r,c,tries FROM push_scripts WHERE live=1 AND u IN (SELECT u FROM push_subs) ORDER BY c, id'))).map((x) => ({ ...x, r: JSON.parse(x.r) })).filter((x) => due(x.r.tf, x.c, now)), say = [], kept = new Map(); let runs = 0;
  const read = (k, n, tf) => { const id = [k, tf, n].join('|'); if (!kept.has(id)) kept.set(id, io.bars(k, n, tf).catch(() => null)); return kept.get(id); };
  const load = async (k, id, fs, from, to) => ((await read(k, Math.min(5000, Math.ceil((now / 1000 - from) / fs) + 2), id)) || []).filter((b) => b.time >= from && b.time < to);
  for (const x of L) {
    if (runs >= RUNS) break; const { r } = x, sec = R.SEC[r.tf], bars = await read(r.k, BARS, r.tf); if (!bars || bars.length < 5) continue;
    const done = R.closed(bars, r.tf, now / 1000), upTo = done.length ? done[done.length - 1].time + sec : 0; if (upTo <= x.c) continue;
    // counted before it is worked out: a script that breaks the timer off is not tried for ever, and a second timer does not do it again
    const mine = await db.prepare('UPDATE push_scripts SET tries=tries+1 WHERE id=? AND c=? AND tries=?').bind(x.id, x.c, x.tries).run(); if (!mine.meta || !mine.meta.changes) continue; runs++;
    const to = (u) => u === x.u, title = `${r.name}, ${nameOf(r.k)} ${C.TF[r.tf].l}`; let E = null, err = '';
    if (x.tries >= TRIES) err = 'It took too much work for the site.'; else try { E = await work(r, bars, x.c, now, load); } catch (e) { err = String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 200); }
    if (!E) { const stop = x.tries + 1 >= TRIES; await db.prepare('UPDATE push_scripts SET c=?,err=?,live=? WHERE id=?').bind(upTo, err, stop ? 0 : 1, x.id).run(); if (stop) say.push({ id: `sc:${x.id}:${upTo}:off`, kind: 'prices', to, msg: { title, body: `The site stopped watching this script: ${err}`.slice(0, 220), url: '/pro?s=' + r.k, tag: 'sc-' + x.id } }); continue; }
    const last = E[E.length - 1]; await db.prepare(`UPDATE push_scripts SET c=?,tries=0,err=''${last ? ',fired=?,said=?' : ''} WHERE id=?`).bind(...[upTo, ...(last ? [Math.floor(now / 1000), last.text.slice(0, 160)] : []), x.id]).run();
    for (const e of E) say.push({ id: 'sc:' + sha([x.id, e.w, e.key].join('\0')), kind: 'prices', to, msg: { title: title.slice(0, 90), body: e.text.slice(0, 220), url: '/pro?s=' + r.k, tag: 'sc-' + sha([x.id, e.w].join('|')).slice(0, 12) } });
  }
  return { say, runs };
}
module.exports = { TABLE, MAX, RUNS, TRIES, clean, idOf, list, put, work, run, tfsOf };
