// The hour's orders without the start-up wait (29 Nov 2026, owner: "Can we increase the speed of the orders?", "Yes").
//   node council/order-runner.mjs <dataDir>     (council.yml's hour watcher, about 30 s before every hour, under the job locks)
// What the hourly rules of council/nq-demo.mjs (Nasdaq l1 / l5, USD/JPY morning breakout, gold 8-swing break; live and demo)
// lost before: a new node process, a candle read, then a cTrader connect (about 0.8 s) for each pass, the live job and the demo
// job one after the other. Here ONE process opens both connections before the hour, through the SAME connect of each mode
// (council/live.mjs liveConnect with every live check, or council/gotobi.mjs connect: demo host and isLive false), and from
// half a second past the hour runs nq-demo's own step() for live and demo side by side every half second, handing the open
// connection in, until each has done its hour (or 90 s pass). DEMO ONLY until the owner has seen its timings against the
// current path (owner, 29 Nov 2026: demo first): the live account joins only with ORDER_RUNNER_LIVE=on AND the live lock taken
// in council.yml; until then the live job keeps its own path and its lock is never held here. Nothing about a rule, a size, a stop or the daily stop changes:
// step() is the same code the job runs. A connection that cannot be opened is left to step(), which connects as before.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { step, oandaH1 } from './nq-demo.mjs';
import { modeOf } from './live.mjs';
import { connect, accountFor } from './gotobi.mjs';
import { readConfig } from './owner-config.mjs';
import { scrubber } from './ctrader-mirror.mjs';

export const EARLY_S = 30, START_MS = 1000, TICK_MS = 500, UNTIL_S = 90;
const WAITING = new Set(['waiting for the candle of this hour']);
// a step is finished for this hour unless it is waiting for the hour's candle or a read failed (then it is asked again)
export const finished = (r) => !!r && !r.error && !(r.skipped && WAITING.has(r.skipped));
export function accountOf(mode, cfg, env, dir) {
  const X = modeOf(mode, cfg, env, { dir, name: 'nq', file: '', label: (x) => x, connect });
  if (X.live) return X.off ? null : { X, account: X.account };
  const C = cfg.nq || {}; if (C.on === false) return null;
  return { X, account: (C.account && String(C.account)) || accountFor(dir, env, { gotobi: cfg.gotobi }) };
}
export async function run({ env = process.env, dir = 'data', WS = globalThis.WebSocket, clock = () => Date.now(), bars = oandaH1, save = null, log = console.log, sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms))) } = {}) {
  const scrub = scrubber(env), cfg = readConfig(dir), H = Math.ceil(clock() / 3600e3) * 3600e3;   // the next hour, in ms
  await sleep(H - EARLY_S * 1000 - clock());
  const sessions = {}, modes = env.ORDER_RUNNER_LIVE === 'on' ? ['live', 'demo'] : ['demo'], t0 = {};
  await Promise.all(modes.map(async (m) => { const a = accountOf(m, cfg, env, dir); if (!a || !a.account) return;
    try { const c = await a.X.connect({ env, dir, account: a.account, WS, scrub }); sessions[m] = { account: String(a.account), ...c }; }
    catch (e) { log(`order runner: ${m} connection not opened early (${scrub(String((e && e.message) || e)).slice(0, 120)}); the step connects itself`); } }));
  const pre = (m) => (sessions[m] ? async (account) => { if (String(account) !== sessions[m].account) throw new Error('another account than the one opened'); return { s: sessions[m].s, ctid: sessions[m].ctid }; } : null);
  await sleep(H + START_MS - clock());
  const done = {}, out = {};
  try {
    while (modes.some((m) => !done[m]) && clock() < H + UNTIL_S * 1000) {
      const t = clock();
      await Promise.all(modes.filter((m) => !done[m]).map(async (m) => {
        const r = await step({ env, dir, WS, clock, bars, mode: m, session: pre(m), log, save: () => {} }).catch((e) => ({ error: true, why: String(e && e.message || e) }));
        if (finished(r)) { done[m] = true; out[m] = r; t0[m] = clock() - H; }
      }));
      await sleep(t + TICK_MS - clock());
    }
  } finally { for (const m of modes) if (sessions[m]) try { sessions[m].s.close(); } catch (e) {} }
  for (const m of modes) if (out[m] && out[m].did && out[m].did.length) log(`order runner ${m}: ${out[m].did.join(', ')} (${t0[m]} ms after the hour)`);
  if (save) save();
  return { out, at: t0, early: Object.keys(sessions) };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2] || 'data';
  const save = () => { try { execFileSync('node', ['council/datasync.mjs', dir, 'save', `Hour orders ${new Date().toISOString().slice(0, 16)}Z`, 'live', 'nq/trades.json'], { stdio: 'inherit' }); } catch (e) { console.log('order runner: save failed (kept locally)'); } };
  run({ dir, save }).catch((e) => { console.log('order runner: ' + scrubber(process.env)(String((e && e.message) || e)).slice(0, 200)); process.exitCode = 1; });
}
