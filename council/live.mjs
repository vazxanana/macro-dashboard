// The live account (27 Nov 2026, owner: "Ima set up the live account now, risk 0.5 per trade -15% daily stop"; rules: "All" =
// the Nasdaq leads l1 and l5, the USD/JPY morning breakout, the gold and USD/JPY breakouts of the day, the gold 8-swing break).
// THE ONE EXCEPTION TO ABSOLUTE RULE 2, made by the owner on 27 Nov 2026 and written in CLAUDE.md and docs/owner-decisions.md.
// Everything else stays demo: the mirror, the ICT copies, gotobi, DOM, the Equinox and Mosha books never reach this file.
// Three locks, each alone stops it:
//   1. config.json `live = { on: true, account: '*<last digits of the live login>', risk, dayStop }` (off by default);
//   2. the environment's CTRADER_LIVE = 'on' (a repository variable / secret the owner sets);
//   3. the token's account list holds exactly ONE account whose isLive is true and whose login ends in those digits.
// Risk: `risk` of the balance a trade (0.005 = 0.5 %, at most 1 %); daily stop: no NEW order once the balance is `dayStop` (0.15 =
// 15 %) under the UTC day's first balance seen (live/day.json); open positions keep their own stops and exits. Every order has a stop.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { PT, liveSession, session, DEMO_HOST, unseal, seal } from './ctrader-mirror.mjs';
import { writeAtomic } from './jsonio.mjs';

// goldRisk (owner, 27 Nov 2026: "on gold change risk to 3 %", live account): the gold rules (gold breakout, gold 8-swing break)
// risk their own share, at most maxGold 5 %; every other rule keeps `risk` (at most 2 %)
export const LIVE = { risk: 0.005, maxRisk: 0.02, dayStop: 0.15, maxGold: 0.05 };   // maxRisk 2 % (owner, 29 Nov 2026: "2% per trade risk"); maxGold 5 % (27 Nov 2026)
export function liveConfig(cfg) {
  const L = (cfg && cfg.live) || {}, m = /^\*(\d{3,})$/.exec(String(L.account || '').trim());
  if (L.on !== true) return { off: 'live is off in config.json' };
  if (!m) return { off: 'config.json live.account must be "*" and the last digits of the live login' };
  const risk = Math.min(LIVE.maxRisk, Math.max(0.0005, +L.risk || LIVE.risk)), dayStop = Math.min(0.5, Math.max(0.01, +L.dayStop || LIVE.dayStop));
  const goldRisk = L.goldRisk == null ? risk : Math.min(LIVE.maxGold, Math.max(0.0005, +L.goldRisk || risk));
  // only (owner, 29 Nov 2026: "Do everything on the live account" -> "Only obsidian"): 'obsidian' = the live account trades the
  // Obsidian desk's rules alone (council/live-obsidian.mjs) and the earlier live rules send nothing; start + stopAt = the
  // permanent stop ("Stop for good at -50%"): no new order once the balance is stopAt under start, until live.resume
  const out = { account: '*' + m[1], tail: m[1], risk, dayStop, goldRisk };
  if (L.only === 'obsidian') out.only = 'obsidian';
  if (+L.start > 0) out.start = +L.start;
  if (+L.stopAt > 0) out.stopAt = Math.min(0.9, Math.max(0.05, +L.stopAt));
  if (L.resume) out.resume = String(L.resume);
  // from (owner, 29 Nov 2026: "start only from midnight uk"): no new order before this time, and no record filled before it
  if (L.from && Number.isFinite(Date.parse(L.from))) out.from = Math.floor(Date.parse(L.from) / 1000);
  // riskBy (owner, 29 Nov 2026: "all the others risk 1% and gold risk the minimum possible, and nasdaq risk 3%"): a risk share per
  // desk market key, over risk / goldRisk, at most 3 %; read by council/live-obsidian.mjs only
  if (L.goldMin === true) out.goldMin = true;
  // goldMax (owner, 29 Nov 2026: "on gold only allow trades that's less than 2%"): a gold trade whose risk is over this share of the balance is skipped
  if (+L.goldMax > 0) out.goldMax = Math.min(LIVE.maxGold, Math.max(0.0005, +L.goldMax));
  // paused / rulesOff (owner, 29 Nov 2026, the Live account page): no new live order at all / none of these Obsidian rules
  if (L.paused === true) out.paused = true;
  if (Array.isArray(L.rulesOff)) out.rulesOff = L.rulesOff.map(String).filter((x) => /^[a-z0-9]{1,6}$/.test(x));
  if (+L.stopLine > 0) out.stopLine = +L.stopLine;
  // count (owner rule live-count-own, 2 Dec 2026): 'own' = the permanent stop counts the bot's own trades only (live-obsidian.mjs totalGate)
  if (L.count === 'own') out.count = 'own';
  if (L.riskBy && typeof L.riskBy === 'object') { out.riskBy = {}; for (const [k, v] of Object.entries(L.riskBy)) if (/^[a-z0-9]{2,12}$/.test(k) && +v > 0) out.riskBy[k] = Math.min(0.03, Math.max(0.0005, +v)); }
  // skip (owner, 29 Nov 2026: "Don't add gold for now"): markets the live account never trades (desk market keys, e.g. 'xau')
  if (Array.isArray(L.skip)) out.skip = L.skip.map((x) => String(x).toLowerCase()).filter((x) => /^[a-z0-9]{2,12}$/.test(x));
  return out;
}
export const liveEnvOk = (env) => String(env.CTRADER_LIVE || '').trim().toLowerCase() === 'on' && ['CTRADER_CLIENT_ID', 'CTRADER_CLIENT_SECRET'].every((k) => env[k]) && !!(env.CTRADER_LIVE_ACCESS_TOKEN || env.CTRADER_ACCESS_TOKEN);
// the one live account whose login ends in `tail`; null when none or several (never a demo account)
export function pickLive(list, tail) { const L = (list || []).filter((a) => a.isLive === true && String(a.traderLogin).endsWith(String(tail))); return L.length === 1 ? L[0] : null; }
export async function liveConnect({ env, dir, account, WS, scrub }) {
  const m = /^\*(\d{3,})$/.exec(String(account || '').trim()); if (!m) throw Object.assign(new Error('no live account named'), { final: true });
  if (!liveEnvOk(env)) throw Object.assign(new Error('CTRADER_LIVE is not on'), { final: true });
  let tok = { accessToken: env.CTRADER_LIVE_ACCESS_TOKEN || env.CTRADER_ACCESS_TOKEN };
  if (!env.CTRADER_LIVE_ACCESS_TOKEN) try { const tf = path.join(dir, 'ctrader', 'tokens.json'); if (fs.existsSync(tf)) { const t = unseal(JSON.parse(fs.readFileSync(tf, 'utf8')), env); if (t && t.accessToken) { scrub.add(t.accessToken, t.refreshToken); tok = t; } } } catch (e) {}
  const s = liveSession(WS, scrub);
  try {
    await s.send(PT.APP_AUTH_REQ, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET }, PT.APP_AUTH_RES);
    const list = await s.send(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken: tok.accessToken }, PT.ACCOUNTS_BY_TOKEN_RES), acc = pickLive(list.ctidTraderAccount, m[1]);
    if (!acc) throw Object.assign(new Error(`no single live account with a login ending ${m[1]} on this token`), { final: true });
    const ctid = Number(acc.ctidTraderAccountId);
    await s.send(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: ctid, accessToken: tok.accessToken }, PT.ACCOUNT_AUTH_RES);
    return { s, ctid };
  } catch (e) { s.close(); throw e; }
}
// A member's own live account (30 Nov 2026, owner: "Live money", "Same as me", "Is Carlos"; docs/owner-decisions.md
// item 65). The second exception to absolute rule 2, for the Obsidian desk only. Locks, each alone stops it:
//   1. config.json liveMembers.<who> = { on: true, account: '*<last digits>' } (council/trader.mjs owner rule);
//   2. CTRADER_LIVE = 'on' in the environment (the same switch as the owner's live account);
//   3. the member's OWN sealed approval, council-data ctrader/tokens-<who>.json (written by api/ctrader-link.js when the member
//      approved the app with the "trading" scope, holding the digits the site allows for that member), never the owner's token;
//   4. that token's account list holds exactly ONE account with isLive true and a login ending in the configured digits, and the
//      digits equal the ones sealed beside the token.
// An access token cTrader refuses is refreshed once and the new pair is sealed back into the same file.
export const MEMBERS = { carlos: '0557' };   // must equal api/ctrader-link.js TRADE_MEMBERS (tests/live-member.test.mjs)
// tail = the digits the site allows for this member now (api/ctrader-link.js ?trade-members, the owner's Users page
// perms.liveTrade). With it, the owner's permission is the switch (config liveMembers.<who>.on === false still turns one off);
// without it, the built-in MEMBERS and the config entry decide as before.
export function memberConfig(cfg, who, tail = null) {
  const M = (cfg && cfg.liveMembers && cfg.liveMembers[who]) || {};
  const risk = Number.isFinite(+M.risk) && +M.risk >= 0.0005 && +M.risk <= 0.005 ? +M.risk : null;   // the owner's own risk for this member (3 Dec 2026), never over the members' 0.5 %
  if (tail) { if (!/^\d{3,6}$/.test(String(tail))) return { off: `${who}: bad account digits` }; if (M.on === false) return { off: `liveMembers.${who} is off in config.json` }; return { account: '*' + tail, tail: String(tail), resume: M.resume ? String(M.resume) : null, risk }; }
  const m = /^\*(\d{3,})$/.exec(String(M.account || '').trim());
  if (!MEMBERS[who]) return { off: `${who} is not a live member` };
  if (M.on !== true) return { off: `liveMembers.${who} is off in config.json` };
  if (!m || m[1] !== MEMBERS[who]) return { off: `liveMembers.${who}.account must be "*${MEMBERS[who]}"` };
  return { account: '*' + m[1], tail: m[1], resume: M.resume ? String(M.resume) : null, risk };
}
// The site's addresses, in order (2 Dec 2026). The domain sits behind Cloudflare's bot check, which answered the council's
// GitHub runner 403 (a challenge page, not the site's own answer), so a member's approval was never collected; the Worker's own
// workers.dev address is the same Worker with no such check. A refusal by the SITE itself (JSON) is final and never retried.
export const SITES = ['https://aureumdesk.co.uk', 'https://aureum.meridianx-cloudflare.workers.dev'];
const fromSite = (r) => /json/i.test(String((r.headers && r.headers.get && r.headers.get('content-type')) || '')) && !(r.headers.get('cf-mitigated'));
export async function siteGet(env, pathQuery, key, get = fetch) {
  const list = env.SITE_ORIGIN ? [String(env.SITE_ORIGIN).replace(/\/+$/, '')] : SITES; let last = null, err = null;
  for (const o of list) {
    try {
      const r = await get(o + pathQuery, { headers: { 'x-box-key': key, 'User-Agent': 'aureum-council' }, signal: AbortSignal.timeout(10000) });
      if (r.ok || fromSite(r)) return r;
      last = r;   // blocked on the way (a challenge or an error page): try the next address
    } catch (e) { err = e; }
  }
  if (last) return last; throw err || new Error('no site address');
}
// the member's sealed approval from the site (api/ctrader-link.js ?trade-box), saved to council-data for the next passes
export async function fetchBox(env, who, file, get = fetch) {
  try {
    const key = crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|trade-box|${who}`).digest('hex');
    const r = await siteGet(env, `/api/ctrader-link?trade-box=${encodeURIComponent(who)}`, key, get);
    if (!r.ok) { fetchBox.why = `the site answered ${r.status}` + (fromSite(r) ? '' : ' (blocked before it reached the site)'); return null; } const b = await r.json().catch(() => null); if (!b || !b.iv || !b.data) { fetchBox.why = 'the site sent no approval'; return null; }
    fs.mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(b)); return b;
  } catch (e) { fetchBox.why = 'the site could not be reached: ' + String((e && e.message) || e).slice(0, 60); return null; }
}
const TOKEN_ERR = /TOKEN|CH_ACCESS_TOKEN_INVALID|ACCESS_DENIED|INVALID_REQUEST.*token/i;
// the members the site allows AND who approved trading (api/ctrader-link.js ?trade-members); null when the site cannot answer
export async function fetchMembers(env, get = fetch) {
  try {
    const key = crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|trade-members`).digest('hex');
    const r = await siteGet(env, '/api/ctrader-link?trade-members=1', key, get);
    if (!r.ok) { fetchMembers.why = `the site answered ${r.status}` + (fromSite(r) ? '' : ' (blocked before it reached the site)'); return null; }
    const j = await r.json().catch(() => null); if (!j || !Array.isArray(j.members)) { fetchMembers.why = 'the site sent no list'; return null; }
    // one entry per ACCOUNT (2 Dec 2026, owner: "Can be either live or demo account or both"): a member's approval may hold
    // several accounts, live and demo; the first is kept under live/<member>/, the others under live/<member>-<digits>[d]/
    const out = [];
    for (const x of j.members) {
      if (!x || !/^[a-z0-9-]{1,24}$/.test(x.u) || x.u === 'owner' || !/^\d{3,6}$/.test(String(x.tail))) continue;
      const at = typeof x.at === 'string' && Number.isFinite(Date.parse(x.at)) ? { at: x.at } : {};
      const tOf = (o) => (o && typeof o.test === 'string' && Number.isFinite(Date.parse(o.test)) ? { test: o.test } : {});   // a test trade the member asked for on their Profile
      const accs = (Array.isArray(x.accounts) ? x.accounts : []).filter((a) => a && /^\d{3,6}$/.test(String(a.tail))).slice(0, 4);
      if (!accs.length) { out.push({ u: x.u, tail: String(x.tail), ...at, ...tOf(x) }); continue; }
      accs.forEach((a, i) => out.push({ u: x.u, tail: String(a.tail), ...at, ...tOf(a), ...(a.live === true ? {} : { demo: true }), ...(i ? { sub: `${x.u}-${a.tail}${a.live === true ? '' : 'd'}` } : {}) }));
    }
    return out;
  } catch (e) { fetchMembers.why = 'the site could not be reached: ' + String((e && e.message) || e).slice(0, 60); return null; }
}
// at = when the site says the member last approved: a kept copy from an earlier approval is replaced (its tokens may be
// view only, or revoked)
export function memberConnectFor(who, allowed = MEMBERS[who], at = null, { demo = false } = {}) {
  return async function memberConnect({ env, dir, account, WS, scrub }) {
    const m = /^\*(\d{3,})$/.exec(String(account || '').trim()); if (!m || !allowed || m[1] !== String(allowed)) throw Object.assign(new Error('no member account named'), { final: true });
    if (!liveEnvOk(env)) throw Object.assign(new Error('CTRADER_LIVE is not on'), { final: true });
    const tf = path.join(dir, 'ctrader', `tokens-${who}.json`); let box = null;
    try { box = JSON.parse(fs.readFileSync(tf, 'utf8')); } catch (e) {}
    if (box && at && box.at !== at) box = null;
    if (!box) box = await fetchBox(env, who, tf);   // the site keeps the approval when it cannot write council-data
    if (!box) throw Object.assign(new Error(`${who}'s trading approval could not be collected (${fetchBox.why || 'none stored'})`), { final: true });
    const named = Array.isArray(box.accounts) ? box.accounts.some((a) => a && String(a.tail) === m[1] && (a.live === true) === !demo) : !demo && String(box.tail) === m[1];
    if (!named) throw Object.assign(new Error(`${who}'s approval is for another account`), { final: true });
    let tok; try { tok = unseal(box, env); } catch (e) { throw Object.assign(new Error(`${who}'s approval could not be read`), { final: true }); }
    scrub.add(tok.accessToken, tok.refreshToken);
    const s = demo ? session(WS, scrub, DEMO_HOST) : liveSession(WS, scrub);   // a demo account is traded on cTrader's demo server
    try {
      await s.send(PT.APP_AUTH_REQ, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET }, PT.APP_AUTH_RES);
      let list;
      try { list = await s.send(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken: tok.accessToken }, PT.ACCOUNTS_BY_TOKEN_RES); }
      catch (e) {
        if (!TOKEN_ERR.test(String(e.code || e.message)) || !tok.refreshToken) throw e;
        const r = await s.send(PT.REFRESH_TOKEN_REQ, { refreshToken: tok.refreshToken }, PT.REFRESH_TOKEN_RES);
        if (!r.accessToken || !r.refreshToken) throw new Error('token refresh returned no tokens');
        scrub.add(r.accessToken, r.refreshToken); tok = { accessToken: r.accessToken, refreshToken: r.refreshToken, rotatedAt: new Date().toISOString() };
        writeAtomic(tf, JSON.stringify({ ...seal(tok, env), u: who, tail: box.tail, ...(Array.isArray(box.accounts) ? { accounts: box.accounts } : {}), at: box.at, rotatedAt: tok.rotatedAt }));   // the old refresh token is spent: keep the new pair at once
        list = await s.send(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken: tok.accessToken }, PT.ACCOUNTS_BY_TOKEN_RES);
      }
      // cTrader says what the approval allows: a view-only one can read the account and never trade it (2 Dec 2026)
      if (list.permissionScope === 0 || list.permissionScope === 'SCOPE_VIEW') throw Object.assign(new Error(`${who}'s approval is view only on cTrader: no order can be placed until ${who} removes the app's access in cTrader ID and approves trading again`), { final: true });
      const demos = demo ? (list.ctidTraderAccount || []).filter((a) => a.isLive === false && String(a.traderLogin).endsWith(m[1])) : null;
      const acc = demo ? (demos.length === 1 ? demos[0] : null) : pickLive(list.ctidTraderAccount, m[1]);
      if (!acc) throw Object.assign(new Error(`no single ${demo ? 'demo' : 'live'} account with a login ending ${m[1]} on ${who}'s approval`), { final: true });
      const ctid = Number(acc.ctidTraderAccountId);
      await s.send(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: ctid, accessToken: tok.accessToken }, PT.ACCOUNT_AUTH_RES);
      return { s, ctid };
    } catch (e) { s.close(); throw e; }
  };
}
// The owner's demo accounts that trade Obsidian Original (22 Dec 2026, the Live page's switches: api/ctrader-link.js ?trade-original).
// Demo server only, and only the account id the owner switched on. The approval is held in memory: nothing is written.
export async function fetchOriginal(env, get = fetch) {
  try {
    const key = crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|trade-original`).digest('hex');
    const r = await siteGet(env, '/api/ctrader-link?trade-original=1', key, get);
    if (!r.ok) { fetchOriginal.why = `the site answered ${r.status}`; return null; }
    const j = await r.json().catch(() => null); if (!j || !Array.isArray(j.accounts)) { fetchOriginal.why = 'the site sent no list'; return null; }
    const token = j.box ? unseal(j.box, env).accessToken : null, seen = new Set();
    return j.accounts.filter((a) => a && /^original-[0-9a-f]{12}$/.test(a.ref) && /^[1-9][0-9]{0,15}$/.test(String(a.id)) && Number.isSafeInteger(a.at) && !seen.has(String(a.id)) && seen.add(String(a.id)))
      .map((a) => ({ ref: a.ref, id: String(a.id), on: a.on === true, at: Math.floor(a.at / 1000), token }));
  } catch (e) { fetchOriginal.why = 'the site could not be reached'; return null; }
}
export function originalConnectFor({ id, token }) {
  return async function originalConnect({ env, WS, scrub }) {
    if (!token) throw Object.assign(new Error('no trading approval: reconnect cTrader on the Live page'), { final: true });
    scrub.add(token); const s = session(WS, scrub, DEMO_HOST);
    try {
      await s.send(PT.APP_AUTH_REQ, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET }, PT.APP_AUTH_RES);
      const list = await s.send(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken: token }, PT.ACCOUNTS_BY_TOKEN_RES);
      if (list.permissionScope === 0 || list.permissionScope === 'SCOPE_VIEW') throw Object.assign(new Error('the approval is view only'), { final: true });
      const acc = originalAccount(list.ctidTraderAccount, id, env.CTRADER_ACCOUNT_ID);
      await s.send(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: Number(id), accessToken: token }, PT.ACCOUNT_AUTH_RES);
      return { s, ctid: Number(acc.ctidTraderAccountId) };
    } catch (e) { s.close(); throw e; }
  };
}
// the one demo account with this id; never a live one, never the council's own demo account (it trades Obsidian already)
export function originalAccount(list, id, council = '') {
  const hit = (list || []).filter((a) => String(a.ctidTraderAccountId) === String(id)), no = (m) => { throw Object.assign(new Error(m), { final: true }); };
  if (hit.length !== 1) no('the account is not on the approval'); if (hit[0].isLive !== false) no('refused: not a demo account');
  const c = String(council || '').trim(), login = String(hit[0].traderLogin || '');
  if (c && (c === String(id) || c === login || (/^\*\d{3,}$/.test(c) && login.endsWith(c.slice(1))))) no('the council already trades Obsidian on this account: not traded twice');
  return hit[0];
}
// the daily stop: the UTC day's first balance seen is its start; a balance `dayStop` under it allows no new order that day
export function dayGate(dir, balance, now, dayStop, sub = 'live') {
  const f = path.join(dir, sub, 'day.json'), day = new Date(now * 1000).toISOString().slice(0, 10);
  let J = {}; try { J = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}
  if (!(balance > 0)) return { ok: false, why: 'the balance could not be read' };
  if (J.day !== day || !(J.start > 0)) { J = { day, start: balance }; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(J)); }
  const loss = (J.start - balance) / J.start;
  return loss >= dayStop ? { ok: false, why: `daily stop: the balance is ${(loss * 100).toFixed(1)} % under the day's start (${J.start})`, start: J.start, loss } : { ok: true, start: J.start, loss };
}
// what each job reads in its mode: demo = as before, live = this file's lock, account, risk, records, and the old 'lv-' labels (only read since 4 Dec 2026: no order carries a label)
export function modeOf(mode, cfg, env, demo) {
  if (mode !== 'live') return { live: false, ...demo };
  const L = liveConfig(cfg);
  return { live: true, off: L.off || (L.only === 'obsidian' ? 'the live account trades the Obsidian desk only (council/live-obsidian.mjs)' : null) || (!liveEnvOk(env) ? 'CTRADER_LIVE is not on' : null), account: L.account, risk: L.risk, maxRisk: LIVE.maxRisk, dayStop: L.dayStop, goldRisk: L.goldRisk, maxGold: LIVE.maxGold,
    file: path.join(demo.dir, 'live', demo.name + '.json'), label: (x) => 'lv-' + x, connect: liveConnect };
}
