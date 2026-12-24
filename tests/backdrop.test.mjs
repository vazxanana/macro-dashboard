// Council · the macro backdrop (council/backdrop.mjs, 11 Dec 2026): CondorEdge's keyless macro feeds, one MCP call a day for the central
// banks' meeting odds, and the page's choice of readings per market. Offline: small copies of the real shapes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as B from '../council/backdrop.mjs';

const FEED = { name: 'US Dollar Index (DXY) Regime Indicator', value: '104.20', regime: 'Strong Dollar', change_1d: '+0.10%', change_1w: 'N/A',
  interpretation: 'The US Dollar Index (DXY) is in a strong dollar regime. DXY is currently trading at 104.20, above its average.', timestamp: '2026-12-11T00:51:56.799377Z' };
const SC = { status: 'ok', banks: {
  ECB: { current_policy_rate: 2.5, implied_terminal_rate: null, dominant_theme: 'Higher for Longer (+45 bps over 6M)', next_meetings: [
    { meeting: '2026-12-17', step_delta_bps: 24, prob_cut_pct: 0, prob_hold_pct: 5, prob_hike_pct: 95 }, { meeting: '2027-02-04', prob_cut_pct: 0, prob_hold_pct: 4, prob_hike_pct: 96 }, { meeting: 'soon', prob_cut_pct: 0, prob_hold_pct: 4, prob_hike_pct: 96 }] },
  FED: { current_policy_rate: 4.125, implied_terminal_rate: 4.69, next_meetings: [{ meeting: '2027-01-27', prob_cut_pct: 0, prob_hold_pct: 30, prob_hike_pct: 70 }] },
  BOK: { current_policy_rate: 3.25, next_meetings: [{ meeting: '2027-01-14', prob_cut_pct: 15, prob_hold_pct: 85, prob_hike_pct: 0 }] },
  BOE: { current_policy_rate: 4, next_meetings: [] } } };

test('a feed answer is cut to value, regime, the first sentence; the feed\'s own changes are not kept', () => {
  const p = B.parseFeed(FEED, 'dollar');
  assert.deepEqual(p, { key: 'dollar', name: 'US Dollar Index (DXY) Regime Indicator', value: '104.20', regime: 'Strong Dollar', text: 'The US Dollar Index (DXY) is in a strong dollar regime.', at: '2026-12-11T00:51:56.799Z' });
  assert.equal(B.parseFeed({ ...FEED, regime: '' }, 'x'), null); assert.equal(B.parseFeed(null, 'x'), null); assert.equal(B.parseFeed({ ...FEED, value: null }, 'x'), null);
});

test('a long first sentence ends at a word with an ellipsis, a short one stays whole', () => {
  const long = 'Market breadth for the S&P 500 (US) is showing a deteriorating bear reading. 5.0% of tracked equities are trading above their 50-day moving average and 16.3% above their 200-day moving average, with an advance/decline ratio of 0.15:1 (394 advancing against 2,600 declining names across the index).';
  assert.equal(B.brief(long), 'Market breadth for the S&P 500 (US) is showing a deteriorating bear reading.');
  const one = 'x'.repeat(60) + ' ' + 'word '.repeat(60);
  const b = B.brief(one); assert.ok(b.length <= 201 && b.endsWith('\u2026') && !/ \u2026$/.test(b));
  assert.equal(B.brief('Short one.'), 'Short one.');
});

test('the central banks: the ones the page has, three meetings at most, a bad meeting date or an empty list dropped', () => {
  const b = B.parseBanks(SC);
  assert.deepEqual(Object.keys(b).sort(), ['EUR', 'USD'], 'BOK is not a Markets currency; BOE has no meeting');
  assert.equal(b.EUR.bank, 'European Central Bank'); assert.equal(b.EUR.rate, 2.5); assert.equal(b.EUR.meetings.length, 2, '"soon" is not a date');
  assert.deepEqual(b.EUR.meetings[0], { day: '2026-12-17', cut: 0, hold: 5, hike: 95, step: 24 });
  assert.equal(b.USD.terminal, 4.69); assert.deepEqual(B.parseBanks(null), {}); assert.deepEqual(B.parseBanks({ banks: {} }), {});
});

test('the MCP call: initialize, then the tool; a JSON answer or an event stream; an error answer throws', async () => {
  const calls = [];
  const ok = (body, type = 'application/json', sid) => ({ ok: true, status: 200, headers: { get: (h) => (/session/i.test(h) ? sid || null : type) }, text: async () => body });
  const f = async (url, o) => { const b = JSON.parse(o.body); calls.push([b.method, o.headers['Mcp-Session-Id'] || null]);
    return b.method === 'initialize' ? ok(JSON.stringify({ jsonrpc: '2.0', id: 1, result: {} }), 'application/json', 'abc') : ok('event: message\ndata: ' + JSON.stringify({ jsonrpc: '2.0', id: 2, result: { structuredContent: SC } }) + '\n\n', 'text/event-stream'); };
  const r = await B.mcpCall('central_bank_probabilities', { bank: 'ALL' }, f);
  assert.deepEqual(calls, [['initialize', null], ['tools/call', 'abc']], 'the session id from initialize is sent on');
  assert.equal(r.banks.ECB.current_policy_rate, 2.5);
  const bad = async (url, o) => ok(JSON.stringify({ jsonrpc: '2.0', id: 2, result: { isError: true, content: [] } }));
  await assert.rejects(() => B.mcpCall('x', {}, bad), /gave no data/);
  await assert.rejects(() => B.mcpCall('x', {}, async () => ({ ok: false, status: 429, headers: { get: () => null }, text: async () => '' })), /mcp 429/);
});

test('every feed named is one CondorEdge lists, the file carries the credit line, and no key of any kind is in the job', () => {
  assert.equal(Object.keys(B.FEEDS).length, 7);
  const out = B.build({ dollar: B.parseFeed(FEED, 'dollar') }, B.parseBanks(SC), '2026-12-11T00:00:00Z', '2026-12-11T01:00:00Z');
  assert.match(out.credit, /Source: CondorEdge/); assert.equal(out.banksAt, '2026-12-11T00:00:00Z');
  assert.ok(!/api[_-]?key|apikey|api_token|Bearer|token/i.test(fs.readFileSync(new URL('../council/backdrop.mjs', import.meta.url), 'utf8')));
});

// ---- the page's side
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
const grab = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n  }\n', i) + 4); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const P = new Function('MON', grab('bdPick') + grab('bdOdds') + grab('bdDay') + '\nreturn { bdPick: bdPick, bdOdds: bdOdds, bdDay: bdDay };')(MON);

test('which readings sit around which market', () => {
  assert.deepEqual(P.bdPick({ k: 'usd', cur: true, ccy: 'USD' }), ['fed', 'curve', 'dollar', 'inflation']);
  assert.deepEqual(P.bdPick({ k: 'eur', cur: true, ccy: 'EUR' }), ['dollar', 'fed']);
  assert.deepEqual(P.bdPick({ k: 'xau' }), ['fed', 'dollar', 'inflation', 'risk']);
  assert.deepEqual(P.bdPick({ k: 'nas100', grp: 'Indices' }), ['risk', 'vix', 'breadth', 'erp', 'credit']);
  assert.deepEqual(P.bdPick({ k: 'de40', grp: 'Indices' }), ['risk', 'vix', 'credit', 'dollar']);
  assert.deepEqual(P.bdPick({ k: 'btc', kr: 'XBTUSD' }), ['risk', 'dollar', 'vix', 'fed']);
  assert.deepEqual(P.bdPick({ k: 'wtico' }), ['risk', 'dollar']);
});

test('the odds and the day in words', () => {
  assert.equal(P.bdOdds({ cut: 0, hold: 5, hike: 95 }), '95% hike, 5% hold');
  assert.equal(P.bdOdds({ cut: 6, hold: 90, hike: 4 }), '90% hold, 6% cut, 4% hike');
  assert.equal(P.bdOdds({ cut: 0, hold: 0, hike: 0 }), 'no odds');
  assert.equal(P.bdDay('2026-12-17'), '17 Dec 2026');
});

test('the loop runs it on round 5 of 6; the card is members only, credits the source and sits after the correlations card', () => {
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8'));
  assert.match(y, /i % 6\)\) -eq 5 \]; then timeout \d+ node council\/backdrop\.mjs data \|\| echo/);
  assert.match(js, /cdata\('macro\/backdrop\.json'\)/); assert.match(js, /drawCorr\(c\); drawBackdrop\(c\);/);
  assert.match(js, /Readings from <a href=[^>]*>CondorEdge<\/a>, a reading of public data and futures prices: not advice and not a tested edge\./);
  assert.match(html, /<section class="card glass c-bd" id="bdcard"[^>]*hidden>/);
  assert.ok(/c-bd"[^>]*data-t="fu"/.test(html) && html.includes('"bd bd bd bd"') && html.includes('"bd bd"') && html.includes('"bd"'));
});

test('the readings that stood still are gone: the dollar and the curve come from FRED, no feed change is shown, an old file is cleaned', () => {
  for (const k of ['dollar', 'curve', 'liquidity']) assert.ok(!B.FEEDS[k], k);
  assert.deepEqual(B.kept({ items: { dollar: { key: 'dollar', value: '104.20' }, risk: { key: 'risk', value: '81/100', d1: '+1', w1: '-3' } } }), { risk: { key: 'risk', value: '81/100' } });
  assert.deepEqual(B.kept(null), {});
  const el = { bdcard: { hidden: true }, bd: { innerHTML: '' }, 'bd-note': { innerHTML: '' } };
  const line = (n) => js.slice(js.indexOf('  function ' + n + '('), js.indexOf('\n', js.indexOf('  function ' + n + '(')));
  const draw = new Function('$', 'BY', 'S', 'MON', 'esc', 'num', 'dDay', js.slice(js.indexOf('  var BD_LABEL'), js.indexOf('  function bdPick(')) + line('kdWord') + '\n' + line('kdFmt') + '\n' + line('kdChg') + '\n' + grab('bdPick') + grab('bdOdds') + grab('bdDay') + grab('bdFred') + grab('drawBackdrop') + '\nreturn drawBackdrop;')(
    (id) => el[id], { usd: { k: 'usd', cur: true, ccy: 'USD' } }, { k: 'usd' }, MON, String, (v) => typeof v === 'number' && isFinite(v), (d) => d);
  const items = { dollar: { value: '104.20', regime: 'Strong Dollar', d1: '+0.00%', w1: '+0.00%' }, curve: { value: '+0.0 bps', regime: 'Flat' }, inflation: { value: '2.18%', regime: 'Stable', d1: '+0.01%', w1: '-0.04%' } };
  draw({ bd: { items }, kd: { series: { dollar: { label: 'Broad US dollar index', unit: '', kind: 'pct', v: 125.88, date: '2026-12-18', ch1: 0.575, ch2: 2.227, pct: 100 }, curve: { label: 'US yield curve (10-year less 2-year)', unit: '%', kind: 'diff', v: 0.17, date: '2026-12-23', ch1: -0.02, ch2: -0.12, pct: 4 } } } });
  assert.equal(el.bdcard.hidden, false); assert.ok(!/104\.20|0\.0 bps|a day|0\.01%/.test(el.bd.innerHTML), el.bd.innerHTML);
  assert.match(el.bd.innerHTML, /<b>125\.9<\/b> \u00b7 near the top/); assert.match(el.bd.innerHTML, /<b>0\.17%<\/b> \u00b7 near the bottom/); assert.match(el.bd.innerHTML, /2026-12-18: \+0\.6% on the week, \+2\.2% over a month/);
  assert.match(el['bd-note'].innerHTML, /St\. Louis Fed/);
  draw({ bd: { items } }); assert.ok(!/104\.20/.test(el.bd.innerHTML), 'without FRED there is no dollar reading, never the old one');
});
