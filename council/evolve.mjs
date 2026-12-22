// Council · Evolution of the Obsidian desk (22 Dec 2026, owner: "something that allow self evolution", "yes auto up to demo, start
// building the log and put the plan to work").   node council/evolve.mjs <council-data dir>   (council.yml, every 3rd round)
//   1. LOG: every forward trade is stamped once with the market state at its entry (VIX, trend, volatility, session, news, cost,
//      other trades open) and never re-stamped; its result is added when it closes. obsidian/evolve/log-<YYYY-MM>.json
//   2. PROPOSE: with a free slot, the worst testable slice of the forward record becomes a proposal ("leave these trades out").
//   3. JUDGE: read once, on trades made after the proposal (council/evolve-rules.mjs, the locked part this file cannot change).
//   4. PROMOTE / BURY: a pass becomes the next version, a fail goes to the graveyard and cannot come back under another name.
//   5. ROLL BACK: the trades a version leaves out are still followed on paper; when they start to win, it goes back by itself.
//   6. LEARN: which kinds of idea survive decides which kinds are tried first.
// Reach: the COUNCIL's demo account only (council/live-obsidian.mjs, mode `council`, reads state.json `champion`). A real-money or a
// member's account never reads it: a version goes there only by the owner's own decision. No order, stop, target or size is written
// here. Off: config.json evolve.on = false (nothing is proposed, judged or left out; the log goes on).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeIfChanged, readJson } from './jsonio.mjs';
import { readConfig } from './owner-config.mjs';
import { JUDGE, DIMS, GRAVES, LOGGED_ONLY, marketOf, ruleOf, net, costR, closed, known, traded, stat, judge, rollback, propose, describe, keyOf, validIdea } from './evolve-rules.mjs';

export const SUB = path.join('obsidian', 'evolve');
const iso = (t) => new Date(t * 1000).toISOString(), r3 = (x) => (Number.isFinite(x) ? +x.toFixed(3) : null), DAY = 86400;

// ─── 1. the market state at time t, from values already known then ───
export function vixAt(rows, t) {   // [[date, value]]: the last close dated before the trade's own UTC day
  const day = iso(t).slice(0, 10); let hit = null;
  for (const [d, v] of rows || []) if (d < day && (!hit || d > hit[0]) && Number.isFinite(v)) hit = [d, v];
  return hit && t - Date.parse(hit[0]) / 1000 < 8 * DAY ? { vix: hit[1], vixDate: hit[0] } : { vix: null, vixDate: null };
}
export function dailyAt(bars, t) {   // OANDA daily bars; only a day that had ended by t counts
  const B = (bars || []).filter((b) => b.time + DAY <= t && b.close > 0), n = B.length;
  if (n < 30 || t - B[n - 1].time > 6 * DAY) return { trend: null, vol: null };
  const c = B.map((b) => b.close), avg = (L) => (n >= L ? c.slice(-L).reduce((a, b) => a + b, 0) / L : null), a200 = avg(200);
  const rv = (i) => { let s = 0, m = 0; const v = []; for (let k = i - 19; k <= i; k++) { const x = Math.log(c[k] / c[k - 1]); v.push(x); m += x / 20; } for (const x of v) s += (x - m) ** 2; return Math.sqrt(s / 19); };
  let vol = null; if (n >= 141) { const past = []; for (let i = Math.max(20, n - 253); i < n - 1; i++) past.push(rv(i)); past.sort((a, b) => a - b); vol = rv(n - 1) >= past[past.length >> 1] ? 'high' : 'normal'; }
  return { trend: a200 == null ? null : c[n - 1] > a200 ? 'up' : 'down', vol };
}
export function stamp(r, all, feeds, now) {
  const m = marketOf(r), dims = {}; for (const d of Object.keys(DIMS)) if (d !== 'rule') dims[d] = DIMS[d](r, all);
  const s = { id: r.id, rule: ruleOf(r), market: m, side: r.side, t: r.t, entry: r.entry, stop: r.stop, target: r.target ?? null, ...dims, costR: r3(costR(r)), ...vixAt(feeds.vix, r.t), ...dailyAt((feeds.daily || {})[m], r.t), stampedAt: iso(now) };
  if (!traded(r)) s.paper = true;   // followed on paper, never sent to an account
  if (now - r.t > 2 * 3600) s.late = true;   // stamped after the fact (the desk's trades before this log, or a gap in the loop)
  return s;
}
const result = (r) => ({ R: +r.R, net: r3(net(r)), status: r.status, endT: r.endT ?? null, mfe: r.mfe ?? null });
// a feed that was down leaves a gap; it is filled later from the same dated values, which still end before the entry
export const gap = (e, now) => now - e.t < 60 * DAY && (e.vix == null || e.trend == null || e.vol == null);
function refill(e, feeds) { const x = { ...vixAt(feeds.vix, e.t), ...dailyAt((feeds.daily || {})[e.market], e.t) }; let k = 0;
  for (const f of ['vix', 'vixDate', 'trend', 'vol']) if (e[f] == null && x[f] != null) { e[f] = x[f]; k = 1; } return k; }
// months = { 'YYYY-MM': { v, trades: [] } }: adds what is missing, fills a result once, never rewrites a stamp
export function updateLog(months, recs, feeds, now) {
  let added = 0, ended = 0, filled = 0; const at = new Map(); for (const M of Object.values(months)) for (const e of M.trades) at.set(e.id, e);
  for (const r of recs) { if (r.src !== 'live' || !known(r)) continue; let e = at.get(r.id);
    if (!e) { const k = iso(r.t).slice(0, 7); e = stamp(r, recs, feeds, now); (months[k] ||= { v: 1, month: k, trades: [] }).trades.push(e); months[k].trades.sort((a, b) => a.t - b.t); at.set(r.id, e); added++; }
    if (!('net' in e) && closed(r)) { Object.assign(e, result(r), { net: r3(+r.R - (e.costR ?? 0)) }); ended++; } }
  for (const e of at.values()) if (gap(e, now)) filled += refill(e, feeds);
  return { added, ended, filled };
}
// where the money goes, for reading: every logged value, worst first. No verdict comes from here.
export function readout(months) {
  const T = Object.values(months).flatMap((m) => m.trades).filter((e) => e.net != null && !e.paper), by = new Map();
  const vixBand = (v) => (v == null ? null : v >= 20 ? '20 or more' : 'under 20');
  for (const e of T) for (const [d, v] of [...Object.keys(DIMS).map((d) => [d, d === 'rule' ? e.rule : e[d]]), ['vix', vixBand(e.vix)], ['trend', e.trend && (e.trend === 'up') === (e.side === 'buy') ? 'with' : e.trend ? 'against' : null], ['vol', e.vol]]) {
    if (v == null) continue; const k = `${e.market}|${d}|${v}`; if (!by.has(k)) by.set(k, []); by.get(k).push({ t: e.t, x: e.net }); }
  const slices = [...by].map(([k, L]) => { const [market, by2, value] = k.split('|'); return { market, by: by2, value, ...stat(L), ...(LOGGED_ONLY.includes(by2) ? { readOnly: true } : {}) }; }).filter((s) => s.n >= 10);
  return { all: stat(T.map((e) => ({ t: e.t, x: e.net }))), slices: slices.sort((a, b) => (a.t ?? 0) - (b.t ?? 0)).slice(0, 160) };
}

// ─── 2-6. one turn of the loop ───
export const fresh = (now) => ({ v: 1, since: iso(now), champion: { v: '1.0', skips: [] }, versions: [{ v: '1.0', at: iso(now), change: 'The desk as it is: every rule, every trade', state: 'in force' }],
  running: [], graveyard: GRAVES.map((g) => ({ ...g, from: 'study' })), learn: {} });
export const valid = (S) => !!S && S.v === 1 && S.champion && Array.isArray(S.champion.skips) && S.champion.skips.every(validIdea) && ['versions', 'running', 'graveyard'].every((k) => Array.isArray(S[k])) && S.running.every((x) => validIdea(x) && x.start > 0) && !!S.learn;
const idea = (x) => ({ rule: x.rule, dim: x.dim, val: x.val });
export function turn(S, recs, now, back = null) {
  const did = [], bump = (d, k) => { const l = S.learn[d] ||= { tried: 0, passed: 0 }; l[k]++; };
  const release = (change, skips, extra = {}) => { const v = `1.${S.versions.length}`; for (const x of S.versions) if (x.state === 'in force') x.state = 'kept for rollback';
    S.versions.push({ v, at: iso(now), change, ...extra, state: 'in force' }); S.champion = { v, skips };
    // one change at a time: every other test starts again against the new version, on trades it has not been read on
    for (const c of S.running) { c.start = now; c.at = iso(now); delete c.now; }
    did.push(`version ${v}: ${change}`); };
  if (back && back === S.champion.v && S.champion.skips.length) {   // the owner's own "go back" (api/evolve.js): the newest change comes out
    const k = S.champion.skips.at(-1); S.graveyard.push({ ...idea(k), idea: describe(k), from: 'owner', at: iso(now), why: 'taken back by the owner' });
    release(`Taken back by the owner: ${describe(k)}`, S.champion.skips.slice(0, -1), { rollback: true });
  }
  for (const k of [...S.champion.skips]) {
    const b = rollback(k, k.since, recs); if (!b.back) continue;
    S.graveyard.push({ ...idea(k), idea: describe(k), from: 'rolled back', at: iso(now), why: 'after it was promoted, the trades it left out made money', n: b.n, saved: b.mean });
    const l = S.learn[k.dim]; if (l && l.passed > 0) l.passed--;
    release(`Back out: ${describe(k)}`, S.champion.skips.filter((x) => x !== k), { rollback: true });
  }
  for (const c of [...S.running]) {
    const j = judge(c, c.start, recs, now, S.champion.skips); c.now = { n: j.n, days: j.days, saved: j.mean, t: j.t, need: JUDGE.n };
    if (j.status === 'running' || (j.status === 'promoted' && S.champion.skips.length >= JUDGE.maxSkips)) continue;
    S.running = S.running.filter((x) => x !== c); bump(c.dim, 'tried');
    const test = { n: j.n, days: j.days, saved: j.mean, t: j.t, from: iso(c.start), to: iso(now) };
    if (j.status === 'promoted') { bump(c.dim, 'passed'); release(describe(c), [...S.champion.skips, { ...idea(c), since: now }], { test }); }
    else { S.graveyard.push({ ...idea(c), idea: describe(c), from: 'forward test', at: iso(now), why: j.why, ...test }); did.push(`buried: ${describe(c)} (${j.why})`); }
  }
  if (S.running.length < JUDGE.slots) {
    const taken = [...S.running, ...S.champion.skips, ...S.graveyard].filter(validIdea), active = new Set(recs.filter((r) => r.src === 'live' && now - r.t < 21 * DAY).map(ruleOf));
    const p = propose(recs, { taken, out: S.champion.skips, learn: S.learn, active })[0];   // one a turn: the next one is compared with it first
    if (p) { S.running.push({ ...idea(p), idea: describe(p), start: now, at: iso(now), suggestedBy: p.past }); did.push(`proposed: ${describe(p)}`); }
  }
  return did;
}

// ─── files ───
export async function feedsOf(markets, { get = fetch, base = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/' } = {}) {
  const daily = {}; let vix = [];
  const sig = () => ({ signal: AbortSignal.timeout(20000) });
  await Promise.all([...markets.map(async (m) => { try { const r = await get(`${base.replace(/\/?$/, '/')}bars?sym=${m}&tf=1d&n=500`, sig()); if (r.ok) { const j = await r.json(); if (Array.isArray(j.bars) && j.src === 'OANDA') daily[m] = j.bars; } } catch (e) { /* stamped without it */ } }),
    (async () => { try { const r = await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS&cosd=${iso(Date.now() / 1000 - 120 * DAY).slice(0, 10)}`, { ...sig(), headers: { 'user-agent': 'Mozilla/5.0 (macro desk; public data)', accept: 'text/csv,*/*' } }); if (r.ok) vix = (await r.text()).split('\n').slice(1).map((l) => l.trim().split(',')).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x[0]) && x[1] && x[1] !== '.').map((x) => [x[0], +x[1]]); } catch (e) { /* stamped without it */ } })()]);
  return { daily, vix };
}
export async function run(dir, { now = Math.floor(Date.now() / 1000), feeds = feedsOf } = {}) {
  const D = readJson(path.join(dir, 'obsidian', 'desk.json')); if (D.state !== 'ok' || !Array.isArray(D.value.records)) return { skipped: 'no readable Obsidian desk file' };
  const recs = D.value.records, home = path.join(dir, SUB), months = {};
  for (const f of fs.existsSync(home) ? fs.readdirSync(home) : []) { const m = /^log-(\d{4}-\d\d)\.json$/.exec(f); if (!m) continue; const j = readJson(path.join(home, f)); if (j.state !== 'ok' || !Array.isArray(j.value.trades)) return { skipped: `${f} does not parse: nothing written` }; months[m[1]] = j.value; }
  const St = readJson(path.join(home, 'state.json')); if (St.state === 'corrupt' || (St.state === 'ok' && !valid(St.value))) return { skipped: 'state.json is not readable: nothing written' };
  const have = new Set(Object.values(months).flatMap((m) => m.trades.map((e) => e.id))), need = [...new Set([...recs.filter((r) => r.src === 'live' && known(r) && !have.has(r.id)).map(marketOf), ...Object.values(months).flatMap((m) => m.trades).filter((e) => gap(e, now)).map((e) => e.market)])];
  const log = updateLog(months, recs, need.length ? await feeds(need) : {}, now);
  const S = St.value || fresh(now), ctl = (readConfig(dir) || {}).evolve || {}, on = ctl.on !== false, age = now - Date.parse(D.value.at) / 1000;
  const did = on && age < 6 * 3600 ? turn(S, recs, now, ctl.back) : [];   // an old desk file is logged and never judged on
  S.on = on; S.at = iso(now); S.logged = Object.values(months).reduce((a, m) => a + m.trades.length, 0); S.read = readout(months); S.limits = { need: JUDGE.n, days: JUDGE.days, t: JUDGE.t, slots: JUDGE.slots };
  if (did.length) S.news = [...did.map((x) => ({ at: iso(now), what: x })), ...(S.news || [])].slice(0, 60);
  for (const [k, m] of Object.entries(months)) writeIfChanged(path.join(home, `log-${k}.json`), JSON.stringify(m) + '\n');
  writeIfChanged(path.join(home, 'state.json'), JSON.stringify(S, null, 1) + '\n');
  return { ...log, did, version: S.champion.v, running: S.running.length, buried: S.graveyard.length };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  // the loop's log is public: counts only, no rule or idea
  run(process.argv[2] || 'data').then((r) => console.log(r.skipped ? `Evolution: ${r.skipped}` : `Evolution: ${r.added} trades logged, ${r.ended} results, version ${r.version}, ${r.running} running, ${r.buried} buried`)).catch((e) => { console.error('Evolution failed:', String(e.message || e).slice(0, 160)); process.exit(1); });
}
