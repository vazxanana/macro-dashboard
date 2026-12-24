// AureumTradeLockerBridge.mjs: follows the Aureum Desk's Obsidian desk on TradeLocker DEMO accounts (a prop firm's simulated accounts),
// through TradeLocker's public API, from your own computer. One file, no packages: node AureumTradeLockerBridge.mjs   Guide: tradelocker/README.md
//
// READ THIS FIRST. Obsidian is not a proven edge and was never tested against a prop firm's loss limits. It talks to TradeLocker's demo
// server only, never to the live one. It starts in dry run. Your password stays in aureum-tradelocker.json next to this file: never share it.
//
// How it stays safe: the stop goes in with the order and a position without one is closed; accounts never face opposite ways; a floor and
// a daily loss limit on each account; anything it cannot read means no new trade.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const API = 'https://demo.tradelocker.com/backend-api', MARKETS = ['xau', 'nas100', 'usdcad'];
export const TEMPLATE = { email: '', password: '', server: '', feedUrl: '', accounts: { 'ACCOUNT NUMBER OR NAME': 95500 }, dryRun: true, symbols: { xau: 'XAUUSD', nas100: 'NAS100' }, rules: [], riskPercent: 0.5, dailyLossPercent: 3, dayStartsAt: '17:00', maxOpen: 6, closeBeforeWeekend: false };
const usd = (v) => Math.round(v).toLocaleString('en-US');

export function wrong(c) {   // what is wrong with the settings, or null
  let u; try { u = new URL(c.feedUrl); } catch { return 'feedUrl: paste your feed address from the Profile page.'; }
  if (u.protocol !== 'https:' || !['aureumdesk.co.uk', 'www.aureumdesk.co.uk'].includes(u.hostname) || u.pathname !== '/api/eqx-bridge' || u.searchParams.get('feed') !== 'obsidian') return 'feedUrl: paste your feed address from the Profile page.';
  if (!c.email || !c.password || !c.server) return 'email, password and server: what you type on the TradeLocker sign-in page.';
  const a = Object.entries(c.accounts || {}); if (!a.length || a.some(([n, f]) => !n || !(typeof f === 'number' && f > 0))) return 'accounts: name each account with its floor, as in "123456": 95500.';
  if (typeof c.dryRun !== 'boolean' || typeof c.closeBeforeWeekend !== 'boolean') return 'dryRun and closeBeforeWeekend: true or false.';
  const s = Object.entries(c.symbols || {}); if (!s.length || s.some(([k, v]) => !MARKETS.includes(k) || typeof v !== 'string' || !v)) return 'symbols: "xau", "nas100" or "usdcad" with your broker\'s name for it.';
  if (!Array.isArray(c.rules)) return 'rules: a list.';
  if (!(c.riskPercent > 0 && c.riskPercent <= 2) || !(c.dailyLossPercent >= c.riskPercent && c.dailyLossPercent < 100) || !(Number.isInteger(c.maxOpen) && c.maxOpen > 0)) return 'riskPercent (up to 2), dailyLossPercent (at least the risk of one trade), maxOpen.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.dayStartsAt || '')) return 'dayStartsAt: New York time, as in "17:00".';
  return null;
}
const NYF = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ny = (ms) => { const p = Object.fromEntries(NYF.formatToParts(ms).map((x) => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, wd: p.weekday, hm: +p.hour * 60 + +p.minute }; };
export const dayOf = (ms, at) => { const [h, m] = at.split(':'); return ny(ms - (+h * 60 + +m) * 60e3).day; };
export const weekend = (ms) => { const t = ny(ms); return t.wd === 'Sat' || (t.wd === 'Fri' && t.hm >= 960) || (t.wd === 'Sun' && t.hm < 1085); };
export function parseFeed(text, ms) {
  const rows = text.replace(/\r/g, '').split('\n'), h = /^# eqx-bridge v1,(\d+)$/.exec(rows[0]);
  if (!h || rows[1] !== 'id,desk,market,side,entry,stop,target,filled,state') throw new Error('the feed has another format');
  if (Math.abs(ms / 1000 - +h[1]) > 60) throw new Error("this computer's clock differs from the site's by more than a minute");
  return rows.slice(2).map((r) => r.split(',')).filter((f) => f.length === 9 && f[0]).map((f) => ({ id: f[0], rule: f[1], market: f[2], dir: f[3] === 'buy' ? 1 : f[3] === 'sell' ? -1 : 0, entry: +f[4], stop: +f[5], target: f[6] === '' ? 0 : +f[6], state: f[8] }))
    .filter((l) => l.dir && l.stop > 0 && l.dir * (l.entry - l.stop) > 0 && (l.target === 0 || l.dir * (l.target - l.entry) > 0));   // a stop on the losing side, or no trade
}

export class Bridge {
  // d: now(), sleep(ms), http(method, url, headers, body|null) -> { status, text }, file (state path), say(text)
  constructor(c, d) { this.c = c; this.d = d; this.token = null; this.said = new Set(); this.feed = []; this.feedAt = 0; this.ac = {}; this.st = { v: 1, done: [], acc: {} }; this.canSave = true; this.last = 0; }
  once(k, t) { if (!this.said.has(k)) { this.said.add(k); this.d.say(t); } }
  save() { try { const tmp = this.d.file + '.new'; fs.writeFileSync(tmp, JSON.stringify({ ...this.st, done: this.st.done.slice(-5000) }, null, 1)); fs.renameSync(tmp, this.d.file); this.canSave = true; } catch (e) { this.canSave = false; this.once('save', `Its record of trades could not be saved (${e.message}). No new trade until it can.`); } return this.canSave; }
  load() { if (!fs.existsSync(this.d.file)) return; const s = JSON.parse(fs.readFileSync(this.d.file, 'utf8')); if (s.v !== 1 || !Array.isArray(s.done) || !s.acc) throw new Error('unknown format'); this.st = s; }
  async raw(m, p, a, body) {   // TradeLocker allows about two calls a second
    const wait = this.last + 550 - this.d.now(); if (wait > 0) await this.d.sleep(wait); this.last = this.d.now();
    return this.d.http(m, API + p, { ...(this.token && !p.startsWith('/auth/jwt/token') ? { Authorization: 'Bearer ' + this.token } : {}), ...(a ? { accNum: String(a.accNum) } : {}) }, body || null);
  }
  async login() { this.token = null; const r = await this.raw('POST', '/auth/jwt/token', null, { email: this.c.email, password: this.c.password, server: this.c.server }), j = r.status >= 200 && r.status < 300 ? JSON.parse(r.text) : {}; if (!j.accessToken) throw new Error("TradeLocker's demo server did not accept the email, password or server"); this.token = j.accessToken; this.tokenAt = this.d.now(); }
  async api(m, p, a, body) {
    if (!this.token || this.d.now() - this.tokenAt > 30 * 60e3) await this.login();
    let r = await this.raw(m, p, a, body); if (r.status === 401) { await this.login(); r = await this.raw(m, p, a, body); }
    if (r.status < 200 || r.status > 299) throw new Error(`TradeLocker answered ${r.status}`); const j = JSON.parse(r.text); if (j.s && j.s !== 'ok') throw new Error(`TradeLocker refused: ${j.errmsg || j.s}`); return j.d ?? j;
  }
  async table(a, p, key, cfg) {   // rows without names: the names come from /trade/config
    const rows = (await this.api('GET', `/trade/accounts/${a.id}/${p}`, a))[key]; if (!Array.isArray(rows)) throw new Error('TradeLocker sent no ' + p); const cols = this.cols[cfg];
    return rows.map((r) => { if (r.length !== cols.length) throw new Error(`TradeLocker's ${p} have another format`); return Object.fromEntries(cols.map((k, i) => [k, r[i]])); });
  }
  async positions(a) { return (await this.table(a, 'positions', 'positions', 'positionsConfig')).map((p) => ({ id: String(p.id), inst: String(p.tradableInstrumentId), dir: p.side === 'buy' ? 1 : -1, qty: +p.qty, sl: p.stopLossId && +p.stopLossId ? String(p.stopLossId) : null, open: +p.openDate })); }

  async start() {
    this.load(); const got = (await this.api('GET', '/auth/jwt/all-accounts', null)).accounts || []; if (!got.length) throw new Error('no account was found');
    this.accs = got.map((a) => ({ id: String(a.id), accNum: a.accNum, name: a.name, cur: a.currency, key: Object.keys(this.c.accounts).find((n) => n === String(a.id) || n === a.name) || null }));
    for (const n of Object.keys(this.c.accounts)) if (!this.accs.some((a) => a.key === n)) this.d.say(`Account ${n} was not found. TradeLocker shows: ${this.accs.map((a) => a.name || a.id).join(', ')}.`);
    const cf = await this.api('GET', '/trade/config', this.accs[0]); this.cols = {};
    for (const [k, need] of Object.entries({ positionsConfig: ['id', 'tradableInstrumentId', 'side', 'qty', 'stopLossId', 'openDate'], ordersConfig: ['id', 'stopPrice'], ordersHistoryConfig: ['id', 'positionId'], accountDetailsConfig: ['balance', 'openNetPnL'] })) {
      this.cols[k] = (cf[k]?.columns || []).map((x) => x.id); const miss = need.filter((x) => !this.cols[k].includes(x)); if (miss.length) throw new Error(`TradeLocker's ${k} has no ${miss.join(', ')}`);
    }
    for (const a of this.accs.filter((x) => x.key)) {
      a.mk = {}; const all = (await this.api('GET', `/trade/accounts/${a.id}/instruments`, a)).instruments || [];
      for (const [k, name] of Object.entries(this.c.symbols)) {
        const i = all.find((x) => x.name === name), info = i?.routes?.find((r) => r.type === 'INFO')?.id, trade = i?.routes?.find((r) => r.type === 'TRADE')?.id;
        if (!i || info == null || trade == null) { this.d.say(`${a.name}: ${name} was not found. Set "symbols" to the name TradeLocker shows.`); continue; }
        const x = await this.api('GET', `/trade/instruments/${i.tradableInstrumentId}?routeId=${info}&locale=en`, a), step = +x.lotStep, min = +(x.minLot ?? x.lotStep);
        if (!(+x.lotSize > 0) || !(step > 0) || !(min > 0) || !x.quotingCurrency || !a.cur) { this.d.say(`${a.name}: the contract size of ${name} could not be read, so it is not traded.`); continue; }
        if (x.quotingCurrency !== a.cur && x.baseCurrency !== a.cur) { this.d.say(`${a.name}: ${name} is not priced in the account's currency, so it is not traded.`); continue; }
        a.mk[k] = { name, id: String(i.tradableInstrumentId), info, trade, size: +x.lotSize, step, min, max: +x.maxLot > 0 ? +x.maxLot : Infinity, div: x.quotingCurrency !== a.cur };
      }
    }
    this.d.say(`Started. ${this.c.dryRun ? 'Dry run: no order is sent.' : 'ORDERS ON.'} Obsidian is not a proven edge: demo and simulated accounts only.`);
  }
  async readFeed() {
    try { const r = await this.d.http('GET', this.c.feedUrl, {}, null); if (r.status !== 200) throw new Error(r.status === 401 || r.status === 403 ? 'the address is not accepted: copy it again from your Profile' : 'the site answered ' + r.status); this.feed = parseFeed(r.text, this.d.now()); this.feedAt = this.d.now(); this.said.delete('feed'); }
    catch (e) { this.once('feed', `The feed could not be read (${e.message}). No new trade until it can.`); }
  }
  async round() {
    await this.readFeed(); this.ac = {};
    for (const a of this.accs) { try { this.ac[a.id] = await this.positions(a); } catch (e) { this.ac[a.id] = null; this.once('see' + a.id, `Account ${a.name} could not be read (${e.message}).`); } }   // every account, named or not
    for (const a of this.accs) {
      if (!a.key || !this.ac[a.id]) continue; const s = this.st.acc[a.id] = this.st.acc[a.id] || { day: '', start: 0, blocked: '', floor: 0, open: {} };
      try {
        const v = (await this.api('GET', `/trade/accounts/${a.id}/state`, a)).accountDetailsData, col = this.cols.accountDetailsConfig, bal = +v[col.indexOf('balance')], pl = +v[col.indexOf('openNetPnL')], eq = bal > 0 && Number.isFinite(pl) ? Math.min(bal, bal + pl) : null;
        if (eq != null) this.guard(a, s, eq, bal); const ord = Object.keys(s.open).length ? await this.table(a, 'orders', 'orders', 'ordersConfig') : [], shut = this.c.closeBeforeWeekend && weekend(this.d.now());
        for (const id of Object.keys(s.open)) await this.manage(a, s, s.open[id], ord, shut);
        if (eq != null && !shut && !s.blocked && this.canSave && this.d.now() - this.feedAt < 45e3) for (const l of this.feed) await this.consider(a, s, l, eq);
      } catch (e) { this.once('err' + a.id + e.message, `${a.name}: ${e.message}`); }
    }
  }
  guard(a, s, eq, bal) {
    const floor = this.c.accounts[a.key], day = dayOf(this.d.now(), this.c.dayStartsAt); if (s.blocked === 'floor' && s.floor !== floor) s.blocked = '';
    if (s.day !== day) { s.day = day; s.start = bal; if (s.blocked === 'day') s.blocked = ''; this.save(); }
    if (s.blocked !== 'floor' && eq <= floor) { s.blocked = 'floor'; s.floor = floor; this.save(); this.d.say(`${a.name} is at its floor (${usd(eq)}). Closed, and no more trades on it.`); }
    else if (!s.blocked && eq <= this.dayFloor(s)) { s.blocked = 'day'; this.save(); this.d.say(`${a.name} lost its daily limit. Closed until the next trading day.`); }
  }
  dayFloor(s) { return s.start * (1 - this.c.dailyLossPercent / 100); }
  async close(a, t, why) { if (t.why !== why) this.d.say(`${a.name}: closing ${t.name}, ${why}.`); t.why = why; await this.api('DELETE', `/trade/positions/${t.pos}`, a, { qty: '0' }); this.ac[a.id] = await this.positions(a); }
  // which position an order became: TradeLocker's order history, or the ONE new position of its market, side and size
  async find(a, s, t) {
    if (t.order) { const h = (await this.table(a, 'ordersHistory', 'ordersHistory', 'ordersHistoryConfig')).find((o) => String(o.id) === t.order); if (h && +h.positionId) t.pos = String(h.positionId); }
    if (!t.pos) { const mine = Object.values(s.open).map((x) => x.pos), n = this.ac[a.id].filter((p) => p.inst === t.inst && p.dir === t.dir && Math.abs(p.qty - t.qty) < 1e-9 && !t.before.includes(p.id) && !mine.includes(p.id)); if (n.length === 1) t.pos = n[0].id; }
    if (t.pos) this.save(); return t.pos;
  }
  async manage(a, s, t, ord, shut) {
    if (!t.pos && !await this.find(a, s, t)) { if (this.d.now() - t.sent > 120e3) { delete s.open[t.id]; this.save(); this.d.say(`${a.name}: the ${t.name} order opened nothing.`); } return; }
    const p = this.ac[a.id].find((x) => x.id === t.pos); if (!p) { if (this.d.now() - t.sent < 10e3) return; delete s.open[t.id]; this.save(); this.d.say(`${a.name}: ${t.name} trade ended${t.why ? ` (${t.why})` : ''}.`); return; }
    const l = this.feed.find((x) => x.id === t.id), o = p.sl && ord.find((x) => String(x.id) === p.sl), loose = o && +o.stopPrice > 0 && t.dir * (+o.stopPrice - t.stop) < -0.02 * t.risk;
    const why = !p.sl ? 'it has no stop' : loose ? 'its stop was moved away' : s.blocked ? 'the account is stopped' : shut ? 'the weekend' : l && l.state === 'closed' ? 'the desk closed it' : t.why || null; if (why) await this.close(a, t, why);
  }
  facing(k, dir) {   // an account that could not be read counts as facing
    for (const a of this.accs) { const v = this.ac[a.id]; if (!v) return true; const id = this.accs.find((x) => x.mk?.[k])?.mk[k].id, own = a.mk?.[k]?.id || id; if (v.some((p) => p.inst === own && p.dir !== dir)) return true; if (Object.values(this.st.acc[a.id]?.open || {}).some((t) => t.market === k && t.dir !== dir)) return true; }
    return false;
  }
  async consider(a, s, l, eq) {
    const m = a.mk[l.market], key = a.id + '|' + l.id, c = this.c; if (l.state !== 'open' || !m || s.open[l.id] || this.st.done.includes(key) || this.said.has(key + 'dry') || (c.rules.length && !c.rules.includes(l.rule))) return;
    const skip = (k, why) => this.once(key + k, `${a.name}: ${m.name} trade skipped, ${why}.`);
    if (Object.keys(s.open).length >= c.maxOpen) return skip('max', 'the most trades are open'); if (this.facing(l.market, l.dir)) return skip('face', 'another position faces the other way, or an account could not be read');
    const q = await this.api('GET', `/trade/quotes?tradableInstrumentId=${m.id}&routeId=${m.info}`, a), px = +(l.dir > 0 ? q.ap : q.bp); if (!(px > 0)) return;
    const risk = Math.abs(l.entry - l.stop), drift = l.dir * (px - l.entry) / risk, dist = l.dir * (px - l.stop); if (Math.abs(drift) > 0.5) return skip('far', `the price is ${drift.toFixed(2)} R from the desk's entry`);
    if (dist <= 0 || (l.target > 0 && l.dir * (l.target - px) <= 0)) return skip('past', 'the price is at its stop or target');
    const one = dist * m.size / (m.div ? px : 1), room = Math.min(eq * c.riskPercent / 100, eq - c.accounts[a.key], eq - this.dayFloor(s)), qty = +(Math.floor(Math.min(room / one, m.max) / m.step + 1e-9) * m.step).toFixed(6);
    if (!(qty >= m.min)) return skip('size', `the smallest size would risk ${usd(one * m.min)} and ${usd(Math.max(0, room))} is allowed`);
    const what = `${a.name}: ${l.dir > 0 ? 'BUY' : 'SELL'} ${qty} lots of ${m.name} near ${px}, stop ${l.stop}${l.target ? `, target ${l.target}` : ''}, risk ${usd(qty * one)}`; if (c.dryRun) return this.once(key + 'dry', what + ' (dry run, nothing sent).');
    const t = { id: l.id, market: l.market, name: m.name, inst: m.id, dir: l.dir, qty, stop: l.stop, risk, sent: this.d.now(), pos: null, order: null, before: this.ac[a.id].map((p) => p.id) }; s.open[l.id] = t; this.st.done.push(key); if (!this.save()) { delete s.open[l.id]; this.st.done.pop(); return; }   // never an order it could forget
    this.d.say(what + '.');
    try { const r = await this.api('POST', `/trade/accounts/${a.id}/orders`, a, { price: 0, qty: String(qty), routeId: String(m.trade), side: l.dir > 0 ? 'buy' : 'sell', validity: 'IOC', tradableInstrumentId: m.id, type: 'market', stopLoss: l.stop, stopLossType: 'absolute', ...(l.target > 0 ? { takeProfit: l.target, takeProfitType: 'absolute' } : {}) }); t.order = r.orderId ? String(r.orderId) : null; }
    catch (e) { this.d.say(`${a.name}: the entry failed (${e.message}).`); }   // it may still have gone through: looked for below and in the next rounds
    this.save();
    for (let i = 0; i < 4; i++) { this.ac[a.id] = await this.positions(a); if (t.pos || await this.find(a, s, t)) { const p = this.ac[a.id].find((x) => x.id === t.pos); if (p?.sl) return; if (p && i === 3) return this.close(a, t, 'its stop did not show'); } await this.d.sleep(500); }
  }
}

// ---- the program
async function http(method, url, headers, body) { const r = await fetch(url, { method, headers: { Accept: 'application/json, text/csv', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000), redirect: 'error' }); return { status: r.status, text: await r.text() }; }
async function main() {
  const dir = path.dirname(fileURLToPath(import.meta.url)), cf = path.join(dir, 'aureum-tradelocker.json'), lock = path.join(dir, 'aureum-tradelocker.lock');
  const stamp = (t) => { const s = `${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC  ${t}`; console.log(s); try { fs.appendFileSync(path.join(dir, 'aureum-tradelocker.log'), s + '\n'); } catch {} };
  if (process.env.CI || process.env.GITHUB_ACTIONS || process.env.CODESPACES) return stamp('Not started: run this on your own computer.');
  if (!fs.existsSync(cf)) { fs.writeFileSync(cf, JSON.stringify(TEMPLATE, null, 2), { mode: 0o600 }); return stamp(`Fill in ${cf}, then start again. That file holds your password: never share it.`); }
  let c; try { c = { ...TEMPLATE, ...JSON.parse(fs.readFileSync(cf, 'utf8')) }; } catch (e) { return stamp(`Not started: ${cf} is not valid JSON (${e.message}).`); }
  const bad = wrong(c); if (bad) return stamp('Not started: ' + bad);
  try { fs.writeFileSync(lock, String(process.pid), { flag: 'wx' }); } catch { let alive = false; try { process.kill(+fs.readFileSync(lock, 'utf8'), 0); alive = true; } catch {} if (alive) return stamp('Not started: it already runs in another window.'); fs.writeFileSync(lock, String(process.pid)); }
  process.on('exit', () => { try { fs.unlinkSync(lock); } catch {} });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), b = new Bridge(c, { now: Date.now, sleep, http, file: path.join(dir, 'aureum-tradelocker-state.json'), say: stamp }); let stop = false;
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stop = true; });
  for (;;) { try { await b.start(); break; } catch (e) { stamp(`Not started yet: ${e.message}. Trying again in a minute.`); for (let i = 0; i < 60 && !stop; i++) await sleep(1000); if (stop) return; } }
  while (!stop) { const t = Date.now(); try { await b.round(); } catch (e) { b.once('round' + e.message, 'Error: ' + e.message); } await sleep(Math.max(1000, 8000 - (Date.now() - t))); }
  stamp(Object.values(b.st.acc).some((s) => Object.keys(s.open).length) ? 'Stopped with trades open. Their stops and targets stay at TradeLocker, but the floor and daily limit are not watched now.' : 'Stopped.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
