// Council · the desk bot's paper run (22 Dec 2026, owner: "See how this bot is made and replicate and add to the desk"). The whole bot is
// assets/desk-bot.js; this job reads the 4-hour candles, carries the bot on from bot/state.json and writes it back. PAPER ONLY: it knows no
// account and sends nothing. Its textbook settings lost money in its own study (research/edge/desk-bot/RESULT.md); the record runs as an example
// and is kept apart from the council, the ICT desk and every report. Usage: node council/paper-bot.mjs [dataDir]   (council/markets-jobs.sh)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeAtomic } from './jsonio.mjs';
const B = createRequire(import.meta.url)('../assets/desk-bot.js');
const MD = () => (process.env.MD_BASE || 'https://aureumdesk.co.uk/md/').replace(/\/?$/, '/'), N = 1500, KEEP = 400;
const ok = (b) => b && ['time', 'open', 'high', 'low', 'close'].every((k) => Number.isFinite(b[k]) && b[k] > 0) && b.high >= Math.max(b.open, b.close) && b.low <= Math.min(b.open, b.close);

export async function candles(m, now, get = fetch) {
  const r = await get(`${MD()}bars?sym=${m}&tf=4h&n=${N}`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const L = ((await r.json()).bars || []).filter(ok).sort((a, b) => a.time - b.time); if (L.length < 500) throw new Error('only ' + L.length + ' candles');
  return { closed: L.filter((b) => b.time + 14400 <= now), forming: L.find((b) => b.time + 14400 > now) || null };
}
// the study beside the record, short: what the page needs to say what these settings did
export function study(file = fileURLToPath(new URL('../research/edge/desk-bot/result.json', import.meta.url))) {
  try { const r = JSON.parse(fs.readFileSync(file, 'utf8')); return { from: r.from, oosFrom: r.oosFrom, to: r.to, all: r.all, is: r.is, oos: r.oos, ret: r.ret, fall: r.fall, costR: r.costR, pass: r.pass, byStrategy: r.byStrategy, byMarket: r.byMarket, years: r.years, noProtections: { all: r.noProtections.all, oos: r.noProtections.oos, ret: r.noProtections.ret, fall: r.noProtections.fall }, curve: r.curve }; } catch (e) { return null; }
}
export async function run({ dir = 'data', now = Math.floor(Date.now() / 1000), get = fetch, log = console.log } = {}) {
  const f = path.join(dir, 'bot', 'state.json'), cfg = B.clean({}); let old = null;
  if (fs.existsSync(f)) old = JSON.parse(fs.readFileSync(f, 'utf8'));   // an unreadable record stops the job: it is never started again from nothing
  const bars = {}, forming = {}, miss = []; await Promise.all(cfg.markets.map(async (m) => { try { const x = await candles(m, now, get); bars[m] = x.closed; if (x.forming) forming[m] = x.forming; } catch (e) { miss.push(m); log('paper-bot: ' + m + ' ' + (e && e.message)); } }));
  // every market moves on together: one that is missing waits for the next round, or its candles would be skipped for good
  if (miss.length) { if (!old) throw new Error('no candles for ' + miss.join(', ')); return old; }
  const newest = Math.max(...cfg.markets.map((m) => bars[m][bars[m].length - 1].time)), st = old && old.state ? old.state : B.fresh(cfg, newest);
  if (cfg.markets.some((m) => bars[m][0].time > st.at)) throw new Error('the record is older than the candles read; nothing is guessed');
  B.advance(st, bars, cfg, forming); for (const p of st.open) { const x = forming[p.m] || bars[p.m][bars[p.m].length - 1]; p.last = x.close; }
  // older trades leave the file but stay in the count
  const cut = st.closed.length - KEEP; if (cut > 0) { const a = st.past || { n: 0, R: 0, won: 0 }; for (const x of st.closed.splice(0, cut)) { a.n++; a.R += x.R; if (x.R > 0) a.won++; } st.past = a; }
  const out = { v: 1, at: new Date(now * 1000).toISOString(), since: (old && old.since) || new Date(now * 1000).toISOString(), paper: true, settings: cfg, state: st, study: study() };
  fs.mkdirSync(path.dirname(f), { recursive: true }); writeAtomic(f, JSON.stringify(out) + '\n'); log(`paper-bot: ${st.open.length} open, ${st.wait.length} waiting, ${st.closed.length} closed, account ${st.eq.toFixed(2)}`); return out;
}
if (import.meta.url === `file://${process.argv[1]}`) run({ dir: process.argv[2] || 'data' }).catch((e) => { console.error('paper-bot failed:', e && e.message); process.exitCode = 0; });
