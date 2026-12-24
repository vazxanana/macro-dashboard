// AureumTopstepBridge.mjs: follows the Aureum Desk's Obsidian desk on Topstep's SIMULATED accounts (Trading Combine, Express Funded),
// through the TopstepX API, from your own computer. One file, no packages: node AureumTopstepBridge.mjs   Guide: topstep/README.md
//
// READ THIS FIRST. Obsidian is not a proven edge and was never tested against Topstep's loss limits. Topstep bans VPS, VPN and remote
// servers: run it on your own device only. A Live Funded Account is refused (Topstep does not allow bots there either).
// It starts in dry run. The API key stays in aureum-topstep.json next to this file: never share that file.
//
// How it stays safe: one trade a market on each account; the stop goes in straight after the fill, and a position without a full
// stop is closed; flat at the daily flat time; accounts never face opposite ways; a floor and a daily loss limit on each account;
// anything it cannot read means no new trade.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const API = 'https://api.topstepx.com/api', SITE = 'https://aureumdesk.co.uk';
export const TEMPLATE = { userName: '', apiKey: '', feedUrl: '', accounts: { 'ACCOUNT NAME AS TOPSTEPX SHOWS IT': 48500 }, dryRun: true, markets: ['nas100', 'xau'], rules: [], riskDollars: 100, dailyLoss: 300, maxContracts: 2, flatTime: '16:00',
  earlyDays: ['2026-12-24', '2027-01-18', '2027-02-15', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-11-26', '2027-12-24'] };
const MK = { xau: { sym: 'xau', root: 'MGC', family: ['MGC', 'GCE'] }, nas100: { sym: 'nas100', root: 'MNQ', family: ['MNQ', 'ENQ'] } };
const DRIFT = 0.5, BASIS_MIN = 5, STOPS = [3, 4], OPEN = [1, 6, 7, 8];     // order types and states as the API numbers them
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');

// ---- settings: what is wrong with them, or null
export function wrong(c) {
  let u; try { u = new URL(c.feedUrl); } catch { return 'feedUrl: paste your feed address from the Profile page.'; }
  if (u.protocol !== 'https:' || !['aureumdesk.co.uk', 'www.aureumdesk.co.uk'].includes(u.hostname) || u.pathname !== '/api/eqx-bridge' || u.searchParams.get('feed') !== 'obsidian') return 'feedUrl: paste your feed address from the Profile page.';
  if (!c.userName || !c.apiKey) return 'userName and apiKey: your TopstepX user name and API key.';
  const a = Object.entries(c.accounts || {}); if (!a.length || a.some(([n, f]) => !n || !(typeof f === 'number' && f > 0))) return 'accounts: name each account with its floor, as in "50KTC-123": 48500.';
  if (typeof c.dryRun !== 'boolean') return 'dryRun: true or false.';
  if (!Array.isArray(c.markets) || !c.markets.length || c.markets.some((m) => !MK[m])) return 'markets: "nas100", "xau" or both.';
  if (!Array.isArray(c.rules) || !Array.isArray(c.earlyDays) || c.earlyDays.some((d) => !/^\d{4}-\d\d-\d\d$/.test(d))) return 'rules and earlyDays: lists, with days as YYYY-MM-DD.';
  if (!(c.riskDollars > 0) || !(c.dailyLoss >= c.riskDollars) || !(Number.isInteger(c.maxContracts) && c.maxContracts > 0)) return 'riskDollars, dailyLoss, maxContracts: the daily limit must be at least the risk of one trade.';
  const m = /^(\d\d):(\d\d)$/.exec(c.flatTime || ''), t = m ? +m[1] * 60 + +m[2] : 0; if (!m || +m[2] > 59 || t < 540 || t > 970) return 'flatTime: New York time between 09:00 and 16:10.';
  return null;
}
// ---- New York's clock: 'trade', 'noentry' (the last 30 minutes) or 'flat'
const NYF = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ny = (ms) => { const p = Object.fromEntries(NYF.formatToParts(ms).map((x) => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, wd: p.weekday, hm: +p.hour * 60 + +p.minute }; };
export function windowOf(ms, c) {
  const t = ny(ms), [h, m] = c.flatTime.split(':'), cut = Math.min(+h * 60 + +m, c.earlyDays.includes(t.day) ? 765 : 1e9);
  if (t.wd === 'Sat' || (t.wd === 'Sun' && t.hm < 1085) || (t.wd === 'Fri' && t.hm >= cut)) return 'flat';
  if (t.wd === 'Sun' || t.hm >= 1085) return 'trade';
  return t.hm >= cut ? 'flat' : t.hm >= cut - 30 ? 'noentry' : 'trade';
}
export const dayOf = (ms) => { const t = ny(ms); return t.hm >= 1080 ? ny(ms + 6 * 3600e3).day : t.day; };
export function parseFeed(text, ms) {
  const rows = text.replace(/\r/g, '').split('\n'), h = /^# eqx-bridge v1,(\d+)$/.exec(rows[0]);
  if (!h || rows[1] !== 'id,desk,market,side,entry,stop,target,filled,state') throw new Error('the feed has another format');
  if (Math.abs(ms / 1000 - +h[1]) > 60) throw new Error("this computer's clock differs from the site's by more than a minute");
  return rows.slice(2).map((r) => r.split(',')).filter((f) => f.length === 9 && f[0]).map((f) => ({ id: f[0], rule: f[1], market: f[2], dir: f[3] === 'buy' ? 1 : f[3] === 'sell' ? -1 : 0, entry: +f[4], stop: +f[5], target: f[6] === '' ? 0 : +f[6], state: f[8] }))
    .filter((l) => l.dir && l.stop > 0 && l.dir * (l.entry - l.stop) > 0 && (l.target === 0 || l.dir * (l.target - l.entry) > 0));   // a stop on the losing side, or no trade
}
export const snap = (v, tick, up) => +((up ? Math.ceil(v / tick - 1e-6) : Math.floor(v / tick + 1e-6)) * tick).toFixed(6);

export class Bridge {
  // d: now(), sleep(ms), http(url, body|null) -> { status, text }, file (state path), say(text)
  constructor(c, d) { this.c = c; this.d = d; this.token = null; this.said = new Set(); this.feed = []; this.feedAt = 0; this.mk = {}; this.ac = {}; this.st = { v: 1, done: [], acc: {} }; this.canSave = true; }
  once(k, t) { if (!this.said.has(k)) { this.said.add(k); this.d.say(t); } }
  save() { try { const keep = { ...this.st, done: this.st.done.slice(-5000) }, tmp = this.d.file + '.new'; fs.writeFileSync(tmp, JSON.stringify(keep, null, 1)); fs.renameSync(tmp, this.d.file); this.canSave = true; } catch (e) { this.canSave = false; this.once('save', `Its record of trades could not be saved (${e.message}). No new trade until it can.`); } return this.canSave; }
  load() { if (!fs.existsSync(this.d.file)) return; const s = JSON.parse(fs.readFileSync(this.d.file, 'utf8')); if (s.v !== 1 || !Array.isArray(s.done) || !s.acc) throw new Error('unknown format'); this.st = s; }
  async login() { const r = await this.d.http(`${API}/Auth/loginKey`, { userName: this.c.userName, apiKey: this.c.apiKey }), j = r.status === 200 ? JSON.parse(r.text) : {}; if (!j.token) throw new Error('TopstepX did not accept the user name or API key'); this.token = j.token; this.tokenAt = this.d.now(); }
  async api(p, body) {
    if (!this.token || this.d.now() - this.tokenAt > 20 * 3600e3) await this.login();
    let r = await this.d.http(API + p, body, this.token); if (r.status === 401) { await this.login(); r = await this.d.http(API + p, body, this.token); }
    if (r.status !== 200) throw new Error(`TopstepX answered ${r.status}`); const j = JSON.parse(r.text); if (j.success !== true) throw new Error(`TopstepX refused ${p}: ${j.errorMessage || 'error ' + j.errorCode}`); return j;
  }
  // one account's positions and open orders, read together
  async see(id) { const [p, o] = await Promise.all([this.api('/Position/searchOpen', { accountId: id }), this.api('/Order/searchOpen', { accountId: id })]); if (!Array.isArray(p.positions) || !Array.isArray(o.orders)) throw new Error('TopstepX sent no positions or orders'); return { pos: p.positions, ord: o.orders.filter((x) => OPEN.includes(x.status)) }; }
  static held(v, cid) { return v.pos.filter((p) => p.contractId === cid).reduce((s, p) => s + (p.type === 1 ? p.size : p.type === 2 ? -p.size : NaN), 0); }

  async start() {
    this.load(); const got = (await this.api('/Account/search', { onlyActiveAccounts: true })).accounts || [];
    for (const n of Object.keys(this.c.accounts)) if (!got.some((a) => a.name === n)) this.d.say(`Account ${n} was not found. TopstepX shows: ${got.map((a) => a.name).join(', ') || 'none'}.`);
    for (const k of this.c.markets) {
      const x = ((await this.api('/Contract/search', { searchText: MK[k].root, live: false })).contracts || []).find((q) => q.activeContract === true && String(q.id).split('.')[3] === MK[k].root);
      if (!x || !(x.tickSize > 0) || !(x.tickValue > 0)) throw new Error(`no active ${MK[k].root} contract was found`);
      this.mk[k] = { key: k, id: x.id, name: x.name || x.id, tick: x.tickSize, tv: x.tickValue, basis: [], last: 0, at: 0 };
    }
    this.d.say(`Started with ${Object.values(this.mk).map((m) => m.name).join(' and ')}. ${this.c.dryRun ? 'Dry run: no order is sent.' : 'ORDERS ON.'} Obsidian is not a proven edge: simulated accounts only.`);
  }
  async quote(m) {   // the contract's last price, from one-second candles
    const now = this.d.now(), b = (await this.api('/History/retrieveBars', { contractId: m.id, live: false, startTime: new Date(now - 120e3).toISOString(), endTime: new Date(now + 5e3).toISOString(), unit: 1, unitNumber: 1, limit: 200, includePartialBar: true })).bars || [];
    const x = b.map((q) => ({ t: Date.parse(q.t), c: q.c })).filter((q) => q.c > 0).sort((p, q) => q.t - p.t)[0]; if (!x || now - x.t > 30e3) return false; m.last = x.c; m.at = now; return true;
  }
  async prices() {
    const now = this.d.now();
    await Promise.all(Object.values(this.mk).map(async (m) => {
      try {
        if (!await this.quote(m)) return;
        const r = await this.d.http(`${SITE}/md/bars?sym=${MK[m.key].sym}&tf=1m&n=2`, null), k = r.status === 200 ? JSON.parse(r.text).bars.at(-1) : null;
        if (k && k.close > 0 && Math.abs(now / 1000 - k.time) < 120) m.basis = [...m.basis.filter((q) => now - q[0] <= 300e3), [now, m.last - k.close]];
      } catch (e) { this.once('px' + m.key, `${m.name} price could not be read (${e.message}).`); }
    }));
    try { const r = await this.d.http(this.c.feedUrl, null); if (r.status !== 200) throw new Error(r.status === 401 || r.status === 403 ? 'the address is not accepted: copy it again from your Profile' : 'the site answered ' + r.status); this.feed = parseFeed(r.text, now); this.feedAt = now; this.said.delete('feed'); }
    catch (e) { this.once('feed', `The feed could not be read (${e.message}). No new trade until it can.`); }
  }
  base(m) { const now = this.d.now(), x = m.basis.filter((q) => now - q[0] <= 300e3).map((q) => q[1]).sort((a, b) => a - b); if (x.length < BASIS_MIN || now - m.basis.at(-1)[0] > 45e3) return null; const h = x.length >> 1; return x.length % 2 ? x[h] : (x[h - 1] + x[h]) / 2; }

  // one round over the accounts
  async round() {
    const win = windowOf(this.d.now(), this.c), list = (await this.api('/Account/search', { onlyActiveAccounts: true })).accounts || []; this.ac = {};
    for (const a of list) {   // every account is read, named or not: Topstep bans opposite positions across accounts
      try { this.ac[a.name] = { a, v: await this.see(a.id) }; } catch (e) { this.ac[a.name] = { a, v: null }; this.once('see' + a.name, `Account ${a.name} could not be read (${e.message}).`); }
    }
    for (const m of Object.values(this.mk)) if (Object.values(this.st.acc).some((s) => s.open[m.key])) await this.quote(m).catch((e) => this.once('px' + m.key, `${m.name} price could not be read (${e.message}).`));
    for (const n of Object.keys(this.c.accounts)) {
      const x = this.ac[n]; if (!x || !x.v) continue;
      if (x.a.simulated !== true) { this.once('live' + n, `Account ${n} REFUSED: TopstepX does not show it as simulated. This program never trades a live account.`); continue; }
      const s = this.st.acc[n] = this.st.acc[n] || { day: '', start: 0, blocked: '', floor: 0, open: {} };
      try { const eq = this.guard(n, x, s); for (const k of Object.keys(s.open)) await this.manage(n, x, s, s.open[k], win); if (eq != null && win === 'trade' && !s.blocked && x.a.canTrade === true && this.canSave && this.d.now() - this.feedAt < 45e3) for (const l of this.feed) await this.consider(n, x, s, l, eq); }
      catch (e) { this.once('err' + n + e.message, `${n}: ${e.message}`); }
    }
  }
  // the lower of the balance and the balance with open profit or loss; null when it cannot be known
  equity(x) { let u = 0; for (const p of x.v.pos) { const m = Object.values(this.mk).find((q) => q.id === p.contractId); if (!m || !(m.last > 0) || this.d.now() - m.at > 60e3) return null; u += (p.type === 1 ? 1 : -1) * (m.last - p.averagePrice) / m.tick * m.tv * p.size; } const b = x.a.balance; return typeof b === 'number' && b > 0 ? Math.min(b, b + u) : null; }
  guard(n, x, s) {
    const eq = this.equity(x), floor = this.c.accounts[n], day = dayOf(this.d.now()); if (s.blocked === 'floor' && s.floor !== floor) s.blocked = ''; if (eq == null) return null;
    if (s.day !== day) { s.day = day; s.start = eq; if (s.blocked === 'day') s.blocked = ''; this.save(); }
    if (s.blocked !== 'floor' && eq <= floor) { s.blocked = 'floor'; s.floor = floor; this.save(); this.d.say(`${n} is at its floor (${usd(eq)}). Closed, and no more trades on it.`); }
    else if (!s.blocked && eq <= s.start - this.c.dailyLoss) { s.blocked = 'day'; this.save(); this.d.say(`${n} lost its daily limit (${usd(s.start - eq)}). Closed until the next trading day.`); }
    return eq;
  }
  async exit(n, x, t, why) {   // close first, then clear the orders: the stop stays in until the position is gone
    if (t.why !== why) this.d.say(`${n}: closing ${t.contract}, ${why}.`); t.why = why; const id = x.a.id;
    if (Bridge.held(x.v, t.contract) !== 0) await this.api('/Position/closeContract', { accountId: id, contractId: t.contract });
    x.v = await this.see(id); if (Bridge.held(x.v, t.contract) === 0) await this.clear(x, t);
  }
  async clear(x, t) { for (const o of x.v.ord.filter((q) => q.contractId === t.contract)) await this.api('/Order/cancel', { accountId: x.a.id, orderId: o.id }).catch(() => {}); x.v = await this.see(x.a.id); }
  covered(x, t) { return x.v.ord.filter((o) => o.contractId === t.contract && STOPS.includes(o.type) && o.side === (t.dir > 0 ? 1 : 0) && t.dir * (o.stopPrice - t.stop) >= -1e-6).reduce((s, o) => s + o.size - (o.fillVolume || 0), 0); }
  // only the stop rests at Topstep. Its API does not tie a stop to a target, so with the computer off a filled target would leave a
  // stop order that could open a new position: the bridge closes at the target itself (manage).
  async protect(n, x, t) {
    const size = Math.abs(Bridge.held(x.v, t.contract)), side = t.dir > 0 ? 1 : 0; t.bracket = true;
    try { await this.api('/Order/place', { accountId: x.a.id, contractId: t.contract, type: 4, side, size, stopPrice: t.stop }); } catch (e) { return this.exit(n, x, t, `its stop was refused (${e.message})`); }
    x.v = await this.see(x.a.id); if (Bridge.held(x.v, t.contract) !== 0 && this.covered(x, t) !== size) { await this.d.sleep(1500); x.v = await this.see(x.a.id); const h = Math.abs(Bridge.held(x.v, t.contract)); if (h && this.covered(x, t) !== h) return this.exit(n, x, t, 'its stop did not show'); }
  }
  async manage(n, x, s, t, win) {
    const now = this.d.now(), l = this.feed.find((q) => q.id === t.id), held = Bridge.held(x.v, t.contract), m = this.mk[t.market], hit = t.target > 0 && m && m.id === t.contract && now - m.at < 30e3 && t.dir * (m.last - t.target) >= 0;
    if (held === 0) {
      if (!t.bracket && now - t.sent < 10e3) return; if (x.v.ord.some((o) => o.contractId === t.contract)) { await this.clear(x, t); return; }   // no order may outlive its trade
      delete s.open[t.market]; this.save(); this.d.say(`${n}: ${t.contract} trade ended${t.why ? ` (${t.why})` : ''}.`); return;
    }
    const why = s.blocked ? 'the account is stopped' : win === 'flat' ? 'the flat time' : l && l.state === 'closed' ? 'the desk closed it' : hit ? 'the target' : Math.sign(held) !== t.dir || Math.abs(held) > t.qty ? 'its size or side was changed outside the bridge' : t.why || null;
    if (why) return this.exit(n, x, t, why);
    const c = this.covered(x, t); if (c === Math.abs(held)) return;
    if (c === 0 && !t.bracket && !x.v.ord.some((o) => o.contractId === t.contract)) return this.protect(n, x, t);
    return this.exit(n, x, t, 'its stop was missing or the wrong size');
  }
  facing(k, dir) {   // an account that could not be read counts as facing
    for (const [n, x] of Object.entries(this.ac)) { if (!x.v) return true; if (x.v.pos.some((p) => MK[k].family.includes(String(p.contractId).split('.')[3]) && p.type !== (dir > 0 ? 1 : 2))) return true; const s = this.st.acc[n]; if (s && s.open[k] && s.open[k].dir !== dir) return true; }
    return false;
  }
  async consider(n, x, s, l, eq) {
    const m = this.mk[l.market], key = n + '|' + l.id, c = this.c; if (l.state !== 'open' || !m || s.open[l.market] || this.st.done.includes(key) || (c.rules.length && !c.rules.includes(l.rule))) return;
    const skip = (k, why) => this.once(key + k, `${n}: ${m.name} trade skipped, ${why}.`), b = this.base(m); if (b == null || this.d.now() - m.at > 30e3) return this.once('wait' + m.key, `Waiting for enough ${m.name} prices.`);
    if (x.v.pos.some((p) => p.contractId === m.id) || x.v.ord.some((o) => o.contractId === m.id)) return skip('own', "the account already has a position or an order there that is not the bridge's");
    if (this.facing(l.market, l.dir)) return skip('face', 'another account holds the other side, or could not be read');
    const px = m.last, drift = l.dir * (px - b - l.entry) / Math.abs(l.entry - l.stop), stop = snap(l.stop + b, m.tick, l.dir > 0), target = l.target > 0 ? snap(l.target + b, m.tick, l.dir < 0) : 0;   // rounded towards the entry
    if (Math.abs(drift) > DRIFT) return skip('far', `the price has moved ${drift.toFixed(2)} R from the desk's entry`);
    if (l.dir * (px - stop) < 4 * m.tick || (target > 0 && l.dir * (target - px) < 4 * m.tick)) return skip('past', 'the price is at its stop or target');
    const one = (l.dir * (px - stop) / m.tick + 3) * m.tv, room = Math.min(c.riskDollars, eq - c.accounts[n], eq - (s.start - c.dailyLoss)), qty = Math.min(c.maxContracts, Math.floor(room / one + 1e-9));
    if (qty < 1) return skip('size', `one contract would risk ${usd(one)} and ${usd(Math.max(0, room))} is allowed`);
    const what = `${n}: ${l.dir > 0 ? 'BUY' : 'SELL'} ${qty} ${m.name} near ${px}, stop ${stop}${target ? `, target ${target}` : ''}, risk ${usd(qty * one)}`; if (c.dryRun) return this.once(key + 'dry', what + ' (dry run, nothing sent).');
    const t = { id: l.id, market: l.market, contract: m.id, dir: l.dir, qty, stop, target, sent: this.d.now(), bracket: false }; s.open[l.market] = t; this.st.done.push(key); if (!this.save()) { delete s.open[l.market]; return; }   // never an order it could forget
    this.d.say(what + '.');
    try { await this.api('/Order/place', { accountId: x.a.id, contractId: m.id, type: 2, side: l.dir > 0 ? 0 : 1, size: qty }); } catch (e) { this.d.say(`${n}: the entry failed (${e.message}).`); }   // it may still have gone through: watched below and in the next rounds
    for (let i = 0; i < 12; i++) {
      x.v = await this.see(x.a.id); const h = Bridge.held(x.v, m.id), busy = x.v.ord.some((o) => o.contractId === m.id && o.type === 2);
      if (h && !busy) { await this.protect(n, x, t); this.save(); return; }
      if (h && i > 3) { await this.clear(x, t); if (Bridge.held(x.v, m.id)) await this.protect(n, x, t); this.save(); return; }
      await this.d.sleep(400);
    }
  }
}

// ---- the program
async function http(url, body, token) { const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Accept: 'application/json, text/csv', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000), redirect: 'error' }); return { status: r.status, text: await r.text() }; }
async function main() {
  const dir = path.dirname(fileURLToPath(import.meta.url)), cf = path.join(dir, 'aureum-topstep.json'), lock = path.join(dir, 'aureum-topstep.lock');
  const stamp = (t) => { const s = `${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC  ${t}`; console.log(s); try { fs.appendFileSync(path.join(dir, 'aureum-topstep.log'), s + '\n'); } catch {} };
  if (process.env.CI || process.env.GITHUB_ACTIONS || process.env.CODESPACES) return stamp('Not started: Topstep bans remote servers. Run this on your own computer.');
  if (!fs.existsSync(cf)) { fs.writeFileSync(cf, JSON.stringify(TEMPLATE, null, 2), { mode: 0o600 }); return stamp(`Fill in ${cf}, then start again. That file holds your API key: never share it.`); }
  let c; try { c = { ...TEMPLATE, ...JSON.parse(fs.readFileSync(cf, 'utf8')) }; } catch (e) { return stamp(`Not started: ${cf} is not valid JSON (${e.message}).`); }
  const bad = wrong(c); if (bad) return stamp('Not started: ' + bad);
  try { fs.writeFileSync(lock, String(process.pid), { flag: 'wx' }); } catch { let alive = false; try { process.kill(+fs.readFileSync(lock, 'utf8'), 0); alive = true; } catch {} if (alive) return stamp('Not started: it already runs in another window.'); fs.writeFileSync(lock, String(process.pid)); }
  process.on('exit', () => { try { fs.unlinkSync(lock); } catch {} });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), b = new Bridge(c, { now: Date.now, sleep, http, file: path.join(dir, 'aureum-topstep-state.json'), say: stamp }); let stop = false, p = 0;
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stop = true; });
  for (;;) { try { await b.start(); break; } catch (e) { stamp(`Not started yet: ${e.message}. Trying again in a minute.`); for (let i = 0; i < 60 && !stop; i++) await sleep(1000); if (stop) return; } }
  while (!stop) {
    try { if (Date.now() - p > 1e4) { p = Date.now(); await b.prices(); } await b.round(); } catch (e) { b.once('round' + e.message, 'Error: ' + e.message); }
    await sleep(Math.max(2000, (1 + 2 * Object.keys(b.ac).length) * 60e3 / 130));   // TopstepX allows 200 calls a minute; this leaves room for orders
  }
  stamp(Object.values(b.st.acc).some((s) => Object.keys(s.open).length) ? 'Stopped with trades open. Their stops stay at Topstep, but nothing closes them at the target or the flat time now.' : 'Stopped.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
