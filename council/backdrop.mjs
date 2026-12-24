// Council · the macro backdrop (11 Dec 2026, owner: "use the full functionality of the APIs" and "use CondorEdge MCP as well").
//
// CondorEdge's keyless macro feeds (condoredge.com/api/canonical/*, all one shape: name, value, regime, change_1d, change_1w,
// interpretation) for the Fed's rate pricing, 5-year breakeven inflation, global risk appetite, US breadth, the VIX, the equity risk
// premium and BBB credit spreads. Three of its feeds are NOT read (24 Dec 2026): the dollar (104.20), the 10Y-2Y curve (+0.0 bps) and
// global liquidity (24.7T) gave the same number and the same change in every copy from 11 to 23 Dec, stamped as fresh each time; the page
// takes the dollar and the curve from FRED (macro/crucial.json). The feeds' own day and week changes stood still in the same way while their
// values moved, or came in the wrong unit, so none is kept. And, through its MCP server (keyless,
// Streamable HTTP, a few calls a day), ONE call a day for `central_bank_probabilities` with bank ALL: the next three meetings of 10
// central banks with the market's cut / hold / hike odds, from the futures curve.
// Writes macro/backdrop.json for the Markets page. Information only: it changes no rule, size or trade; the source is credited.
// A failed feed keeps its last entry; the central-bank call is repeated at most every BANKS_H hours (it is limited per day) and a failure
// keeps the last good one. Usage: node council/backdrop.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://condoredge.com';
export const FEEDS = { fed: 'fed-pricing-curve', inflation: 'inflation-expectation-rate', risk: 'risk-appetite-index',
  breadth: 'market-breadth', vix: 'volatility-dashboard', erp: 'equity-risk-premium', credit: 'credit-spread-heatmap' };
// the MCP bank code → [currency of the Markets page, name shown]
export const BANKS = { FED: ['USD', 'Federal Reserve'], ECB: ['EUR', 'European Central Bank'], BOE: ['GBP', 'Bank of England'], BOJ: ['JPY', 'Bank of Japan'], BOC: ['CAD', 'Bank of Canada'],
  RBA: ['AUD', 'Reserve Bank of Australia'], BANXICO: ['MXN', 'Bank of Mexico'] };
const MAX_AGE_MIN = 55, BANKS_H = 11;

const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);

// the first sentence; one longer than 200 characters ends at a word, with an ellipsis
export function brief(t) {
  const first = String(t).split(/(?<=[.!?])\s+(?=[A-Z0-9])/)[0] || '';
  if (first.length <= 200) return first;
  const cut = first.slice(0, 200), sp = cut.lastIndexOf(' ');
  return (sp > 120 ? cut.slice(0, sp) : cut).replace(/[\s,;:(]+$/, '') + '\u2026';
}
// one canonical feed answer → what the page shows, or null
export function parseFeed(j, key) {
  if (!j || typeof j !== 'object' || j.value == null || !j.regime) return null;
  const first = brief(clean(j.interpretation));
  const at = Date.parse(j.timestamp);
  return { key, name: clean(j.name).slice(0, 80), value: clean(j.value).slice(0, 40), regime: clean(j.regime).slice(0, 60),
    text: first, at: isNaN(at) ? null : new Date(at).toISOString() };
}

// the MCP answer (structuredContent) → per currency: the bank, its rate and the next meetings' odds
export function parseBanks(sc) {
  const out = {};
  if (!sc || typeof sc !== 'object' || !sc.banks) return out;
  for (const [code, [ccy, name]] of Object.entries(BANKS)) {
    const b = sc.banks[code]; if (!b || !Array.isArray(b.next_meetings)) continue;
    const ms = b.next_meetings.map((m) => ({ day: /^\d{4}-\d{2}-\d{2}$/.test(m.meeting || '') ? m.meeting : null, cut: num(m.prob_cut_pct), hold: num(m.prob_hold_pct), hike: num(m.prob_hike_pct), step: num(m.step_delta_bps) }))
      .filter((m) => m.day && m.cut != null && m.hold != null && m.hike != null).slice(0, 3);
    if (!ms.length) continue;
    out[ccy] = { bank: name, code, rate: num(b.current_policy_rate), terminal: num(b.implied_terminal_rate), theme: clean(b.dominant_theme).slice(0, 60) || null, meetings: ms };
  }
  return out;
}

// the last file's readings of the feeds still read; a dropped feed leaves the file
export const kept = (old) => Object.fromEntries(Object.entries((old && old.items) || {}).filter(([k]) => FEEDS[k]).map(([k, { d1, w1, ...x }]) => [k, x]));
export function build(items, banks, banksAt, at = new Date().toISOString()) {
  return { v: 1, at, banksAt, src: 'CondorEdge macro feeds and MCP server, condoredge.com (keyless)', credit: 'Source: CondorEdge (https://condoredge.com)', url: BASE + '/central-banks/global-central-bank-terminal',
    note: 'Market readings of CondorEdge from public data and futures prices. Information only; paper desk.', items, banks };
}

async function getJson(url, ms = 30000) {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(url.split('/').pop() + ' ' + r.status);
  return r.json();
}

// one MCP tool call over Streamable HTTP (a JSON answer or one server-sent event); keyless
export async function mcpCall(name, args, fetchImpl = fetch) {
  const H = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const post = async (body, extra = {}) => {
    const r = await fetchImpl(BASE + '/api/mcp', { method: 'POST', headers: { ...H, ...extra }, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error('mcp ' + r.status);
    const t = await r.text(), m = t.match(/data:\s*(\{[\s\S]*\})\s*$/m);
    return { j: JSON.parse(m ? m[1] : t), sid: r.headers.get('mcp-session-id') };
  };
  const i = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'aureum-council', version: '1' } } });
  const extra = i.sid ? { 'Mcp-Session-Id': i.sid } : {};
  const c = await post({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } }, extra);
  if (!c.j.result || c.j.result.isError || !c.j.result.structuredContent) throw new Error('mcp tool ' + name + ' gave no data');
  return c.j.result.structuredContent;
}

async function main(dir) {
  const f = path.join(dir, 'macro', 'backdrop.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}
  if (old && old.at && Date.now() - Date.parse(old.at) < MAX_AGE_MIN * 6e4) { console.log('backdrop: fresh, kept'); return; }
  const items = kept(old), failed = [];
  for (const [key, feed] of Object.entries(FEEDS)) {
    try { const p = parseFeed(await getJson(`${BASE}/api/canonical/${feed}`), key); if (p) items[key] = p; else failed.push(key); } catch (e) { failed.push(key); }
    await new Promise((r) => setTimeout(r, 500));
  }
  let banks = (old && old.banks) || {}, banksAt = (old && old.banksAt) || null, note = 'banks kept';
  if (!banksAt || Date.now() - Date.parse(banksAt) >= BANKS_H * 36e5) {
    try { const b = parseBanks(await mcpCall('central_bank_probabilities', { bank: 'ALL' })); if (Object.keys(b).length >= 4) { banks = b; banksAt = new Date().toISOString(); note = 'banks read'; } else note = 'banks: too few parsed, kept'; }
    catch (e) { note = 'banks failed (' + String(e && e.message).slice(0, 40) + '), kept'; }
  }
  const n = Object.keys(items).length;
  if (n < 5) throw new Error(`only ${n} feeds read; the last good file is kept`);
  const out = build(items, banks, banksAt);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  console.log(`backdrop: ${n} feeds${failed.length ? ' (not read: ' + failed.join(', ') + ')' : ''}; ${note}; ${Object.keys(banks).length} central banks`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2] || 'data').catch((e) => { console.error('backdrop failed:', e && e.message); process.exitCode = 0; });
