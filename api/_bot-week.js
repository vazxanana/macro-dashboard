// One short message every Sunday (26 Dec 2026, owner: "do all"): what each demo bot made in the last seven days, what it paid in costs, and whether its trades
// so far are what its tests said. Read from the broker's own deals (read messages only); a trade belongs to a bot by its position number, from
// that bot's own record. Changes nothing. A judgement needs 30 trades; before that it says how many there are.
'use strict';
const NEED = 30, Z = 1.645, X_FROM = '2026-12-25';
// what the tests said a trade makes, in R after costs, and its spread: V3 research/edge/v3-one-slot (book B), the desk's rules research/edge/systems-vs-random
// (2025-07 on), the breakouts research/edge/usdjpy-vol-breakout-exec and gold-vol-breakout-forward (the lower of the two)
const BOTS = { v3: { name: 'V3', mean: 0.417, sd: 1.94 }, original: { name: 'Original', mean: 0.135, sd: 0.91 }, x: { name: 'Obsidian X', mean: 0.135, sd: 0.91 }, breakouts: { name: 'Breakouts', mean: 0.105, sd: 1.13 },
  // the two order lists since 29 Dec 2026 (api/_xy-demo.js): each is a new mix of rules that was never tested as one, so it is not judged
  xd: { name: 'Obsidian X (your accounts)' }, yd: { name: 'Obsidian Y (your accounts)' } };
const weekOf = (now) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).map((x) => [x.type, x.value])); return p.weekday === 'Sun' && +p.hour >= 17 ? `${p.year}-${p.month}-${p.day}` : null; };
function verdict(bot, Rs) {
  const n = Rs.length, B = BOTS[bot]; if (B.mean == null) return 'No test of this mix to compare with'; if (n < NEED) return `Too early to judge (${n} of ${NEED} trades)`;
  const m = Rs.reduce((a, b) => a + b, 0) / n, h = Z * B.sd / Math.sqrt(n); return m < B.mean - h ? 'Worse than its tests said' : m > B.mean + h ? 'Better than its tests said' : 'As its tests said';
}
// the R of a V3 trade from the broker's figures: its money per price step times the stop distance it opened with
function v3R(h, o) { const d = h.side === 'buy' ? 1 : -1, move = (h.exit - h.entry) * d, tick = h.entry / o.entryReference, risk = move ? h.gross / move * o.lossTicks * tick : 0; return risk > 0 && Number.isFinite(h.net) ? h.net / risk : null; }
// owns: Map position id -> { bot, R?, order? }; accounts: [{ currency, history }] ; one line a bot that is on or traded
function lines({ owns, accounts, on = [], now }) {
  const G = new Map(on.map((b) => [b, { money: new Map(), n: 0, Rs: [] }]));
  for (const a of accounts) { const P = new Map();
    for (const h of a.history || []) { const k = String(h.positionId), g = P.get(k) || { net: 0, cost: 0, last: '', gross: 0, h }; g.net += h.net || 0; g.gross += h.gross || 0; g.cost += -(h.commission || 0) - (h.swap || 0); if (h.closedAt > g.last) g.last = h.closedAt; P.set(k, g); }
    for (const [pid, g] of P) { const w = owns.get(pid); if (!w) continue; const b = G.get(w.bot) || { money: new Map(), n: 0, Rs: [] }; G.set(w.bot, b);
      const R = w.order ? v3R({ ...g.h, gross: g.gross, net: g.net }, w.order) : w.R; if (Number.isFinite(R)) b.Rs.push(R);
      if (now - Date.parse(g.last) > 7 * 864e5) continue; b.n++; const c = a.currency || '', m = b.money.get(c) || { net: 0, cost: 0 }; m.net += g.net; m.cost += g.cost; b.money.set(c, m); } }
  const cash = (v, c) => `${v < -0.004 ? '−' : v > 0.004 ? '+' : ''}${Math.abs(v).toFixed(2)}${c ? ' ' + c : ''}`;
  return Object.keys(BOTS).filter((b) => G.has(b)).map((b) => { const g = G.get(b), v = verdict(b, g.Rs) + '.';
    return `${BOTS[b].name}: ${g.n ? [...g.money].map(([c, m]) => `${cash(m.net, c)} after ${Math.abs(m.cost).toFixed(2)} of costs`).join(' and ') + `, ${g.n} trade${g.n === 1 ? '' : 's'}` : 'no trade closed'}. ${v}`; });
}
// file(path) -> JSON of the council's data or null; read(days) -> [{ currency, history }] or null when the accounts cannot be read
async function run({ db, now = Date.now(), file, read, tell }) {
  const week = weekOf(now); if (!week || !db) return null; const G = require('./_bot-guard'); await G.ensure(db); const id = 'week:' + week;
  if (await db.prepare('SELECT 1 AS n FROM guard_told WHERE id=?').bind(id).first()) return null;
  const S = require('./_obsidian-original-switches'), V = require('./_xy-demo'), owns = new Map(), on = new Set(); await V.ensure(db);
  const v = await V.state(db); for (const k of ['x', 'y']) if (v.enabled.some((a) => a[k])) on.add(k + 'd');
  const J = await db.prepare("SELECT position_id,intent_json FROM obsidian_v3_demo_journal WHERE position_id IS NOT NULL").all().catch(() => null); for (const r of (J && J.results) || []) { const o = JSON.parse(r.intent_json); owns.set(String(r.position_id), { bot: o.plan === 'x' || o.plan === 'y' ? o.plan + 'd' : 'v3', order: o }); }   // no plan: V3's own trades, before 29 Dec
  const take = (bot, f, from) => { for (const t of (f && f.trades) || []) if (t.positionId && !(from && String(t.openedAt || t.seenAt || '') < from)) owns.set(String(t.positionId), { bot, R: t.R == null ? NaN : +t.R }); };
  for (const [bot, list, name] of [['original', await S.list(db), 'obsidian.json'], ['breakouts', await S.breakouts.list(db), 'vb.json']]) for (const a of list) { if (a.on) on.add(bot); take(bot, await file(`live/${a.ref}/${name}`).catch(() => null)); }
  const c = await file('live/_council/obsidian.json').catch(() => null); if (c) { on.add('x'); take('x', c, X_FROM); }
  if (!on.size && !owns.size) return null;
  const got = await read(90).catch(() => null); if (!got) return { unread: true };   // tried again at the next look, until the day is over
  const L = lines({ owns, accounts: got, on: [...on], now }); if (!L.length) return null;
  const lost = got.filter((a) => a.error).length; if (lost) L.push(`${lost === 1 ? 'One account' : lost + ' accounts'} could not be read and ${lost === 1 ? 'is' : 'are'} not in these figures.`);
  await tell({ title: 'Your demo bots this week', body: L.join('\n'), link: '/live' });
  await db.prepare('INSERT INTO guard_told(id,at) VALUES(?,?) ON CONFLICT(id) DO NOTHING').bind(id, now).run(); return { bots: L.length };
}
module.exports = { BOTS, NEED, weekOf, verdict, v3R, lines, run };
