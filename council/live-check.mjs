// A READ-ONLY check of the live account before trading starts (29 Nov 2026, owner: "Do the last check before the merge so
// midnight we starting good").   node council/live-check.mjs <council-data dir>   (demo-test-order.yml, mode liveread, by hand)
// Connects through council/live.mjs liveConnect (every live lock: config.json live.on, CTRADER_LIVE=on, exactly one live account
// ending in the named digits) and sends only TRADER_REQ, RECONCILE_REQ, SYMBOLS_LIST_REQ and SYMBOL_BY_ID_REQ: no order message.
// Prints no money amount (Actions logs of a public repository are public): whether the account answered, whether the balance is
// at or over the start, open positions / orders (and any without a stop), each Obsidian market offered, and what the smallest
// volume would risk, as a share of the balance, on the median stop of that market's Obsidian records.
import fs from 'node:fs';
import path from 'node:path';
import { PT, scrubber } from './ctrader-mirror.mjs';
import { liveConfig, liveEnvOk, liveConnect } from './live.mjs';
import { SYMBOL, usdPer } from './live-obsidian.mjs';
import { readConfig } from './owner-config.mjs';

const dir = process.argv[2] || 'data', env = process.env, cfg = readConfig(dir), L = liveConfig(cfg), scrub = scrubber(env);
const say = (x) => console.log('live check: ' + x);
if (L.off) { say('OFF: ' + L.off); process.exit(1); }
if (!liveEnvOk(env)) { say('OFF: CTRADER_LIVE is not on, or the app id / secret / token is missing'); process.exit(1); }
let desk = []; try { desk = JSON.parse(fs.readFileSync(path.join(dir, 'obsidian', 'desk.json'), 'utf8')).records || []; } catch (e) { say('obsidian/desk.json could not be read'); }
let s;
try {
  let ctid; ({ s, ctid } = await liveConnect({ env, dir, account: L.account, WS: globalThis.WebSocket, scrub }));
  say(`connected to the one live account ending ${L.tail}`);
  const tr = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid }, PT.TRADER_RES)).trader || {}, md = Number.isFinite(+tr.moneyDigits) ? +tr.moneyDigits : 2, bal = tr.balance != null ? Number(tr.balance) / 10 ** md : null;
  const start = L.start || 200;
  say(`balance read: ${bal != null ? 'yes' : 'NO'}; at or over the start (${start}): ${bal >= start ? 'yes' : 'NO'}; above the stop line: ${bal > start * (1 - (L.stopAt || 0.5)) ? 'yes' : 'NO (waiting for the deposit)'}`);
  const rc = await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES), pos = rc.position || [], ord = rc.order || [];
  say(`open positions ${pos.length} (without a stop: ${pos.filter((p) => !(+p.stopLoss > 0)).length}), resting orders ${ord.length}`);
  const names = (await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES)).symbol || [];
  for (const [mk, nm] of Object.entries(SYMBOL)) {
    const sym = names.find((x) => String(x.symbolName).toUpperCase().replace(/[^A-Z0-9]/g, '') === nm);
    if (!sym) { say(`${nm}: NOT offered on this account`); continue; }
    const I = ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [sym.symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {};
    const R = desk.filter((r) => (r.market || 'xau') === mk && +r.r0 > 0).map((r) => [+r.r0, +r.entry]).sort((a, b) => a[0] - b[0]), med = R.length ? R[R.length >> 1] : null;
    const min = +I.minVolume || +I.stepVolume || 0, risk = med && bal > 0 ? (min / 100) * usdPer(mk, med[0], med[1]) / bal : null;
    const rk = mk === 'xau' ? L.goldRisk : L.risk;
    say(`${nm}: offered; smallest volume ${min / 100} units${risk != null ? `; on the median Obsidian stop it risks ${(risk * 100).toFixed(1)} % of the balance (target ${(rk * 100).toFixed(1)} %)` : ''}`);
  }
  say('done: read only, no order sent');
} catch (e) { say('FAILED: ' + scrub(String((e && e.message) || e)).slice(0, 200)); process.exitCode = 1; }
finally { if (s) try { s.close(); } catch (e) {} }
