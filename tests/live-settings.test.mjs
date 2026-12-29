import { fileURLToPath } from 'node:url';
// node --test tests/live-settings.test.mjs: the owner's live-account settings (29 Nov 2026, the Live account page live.html):
// the rules (api/_live-settings.js), the endpoint (owner only, same origin), and how council/live-obsidian.mjs reads them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readConfig } from '../council/owner-config.mjs';
import { liveConfig } from '../council/live.mjs';
import { candidates } from '../council/live-obsidian.mjs';
const require = createRequire(import.meta.url);
const LS = require('../api/_live-settings.js');
const EP = require('../api/live-settings.js');

test('clean: every field checked, the locks never settable', () => {
  assert.deepEqual(LS.clean({ paused: true, rules: { f1: false }, riskBy: { nas100: 0.03 }, gold: 'min', dayStop: 0.2, stopLine: 600 }), { v: 1, paused: true, rules: { f1: false }, riskBy: { nas100: 0.03 }, gold: 'min', dayStop: 0.2, stopLine: 600 });
  for (const bad of [{ riskBy: { nas100: 0.05 } }, { riskBy: { xau: 0.01 } }, { gold: 0.2 }, { dayStop: 0.9 }, { rules: { zz: true } }, { paused: 'yes' }, { stopLine: -1 }, []])
    assert.throws(() => LS.clean(bad), /must|unknown|object/);
  const c = LS.clean({ on: false, account: '*1', only: 'x', from: 'y' }); assert.deepEqual(c, { v: 1 }, 'live.on, the account, only and from are dropped');
});

test('apply over config.json live, read by readConfig and liveConfig', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lvs-'));
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ live: { on: true, account: '*7653', only: 'obsidian', risk: 0.01, goldMin: true, riskBy: { nas100: 0.03 }, dayStop: 0.2, stopLine: 600 } }));
  assert.equal(liveConfig(readConfig(dir)).riskBy.nas100, 0.03, 'no file: config as it is');
  fs.mkdirSync(path.join(dir, 'owner')); fs.writeFileSync(path.join(dir, LS.PATH), JSON.stringify({ v: 1, paused: true, rules: { f2: false }, riskBy: { nas100: 0.01 }, gold: 'off', dayStop: 0.1, stopLine: 700 }));
  const L = liveConfig(readConfig(dir));
  assert.equal(L.paused, true); assert.deepEqual(L.rulesOff, ['f2']); assert.equal(L.riskBy.nas100, 0.01); assert.deepEqual(L.skip, ['xau']); assert.equal(L.dayStop, 0.1); assert.equal(L.stopLine, 700);
  assert.equal(L.account, '*7653'); assert.equal(L.only, 'obsidian');
  fs.writeFileSync(path.join(dir, LS.PATH), JSON.stringify({ riskBy: { nas100: 9 }, paused: true }));
  assert.equal(liveConfig(readConfig(dir)).riskBy.nas100, 0.03, 'a field that breaks a rule is left out');
  assert.equal(liveConfig(readConfig(dir)).paused, true, 'the valid fields (Pause) still apply');
  fs.writeFileSync(path.join(dir, LS.PATH), '{ not json'); assert.equal(liveConfig(readConfig(dir)).riskBy.nas100, 0.03);
});

test('live-obsidian: paused sends nothing new; a rule off is never sent', () => {
  const src = fs.readFileSync(new URL('../council/live-obsidian.mjs', import.meta.url), 'utf8');
  assert.match(src, /L\.paused \?/); assert.match(src, /rulesOff/);
  const now = 1796000000, r = (k) => ({ id: 'x-' + k, kind: 'obsidian-' + k, market: 'nas100', side: 1, t: now - 60, first: now - 30, entry: 100, stop: 99, target: 102, status: 'open', float: 0 });
  assert.equal(candidates([r('f1'), r('f2')], now).length, 2);
});

test('endpoint: owner only, same origin, writes the cleaned file, never shows the account number', async () => {
  const res = () => { const o = { code: 0, body: null, headers: {} }; o.setHeader = (k, v) => { o.headers[k] = v; }; o.status = (c) => { o.code = c; return o; }; o.json = (b) => { o.body = b; return o; }; return o; };
  let r = res(); await EP.handle({ method: 'GET' }, r, { who: async () => ({ u: 'fred' }) }); assert.equal(r.code, 403);
  r = res(); await EP.handle({ method: 'POST', body: {} }, r, { who: async () => ({ u: 'owner' }), sameOrigin: () => false }); assert.equal(r.code, 403);
  let wrote = null; r = res();
  await EP.handle({ method: 'POST', body: { settings: { paused: true, account: '*1' } } }, r, { who: async () => ({ u: 'owner' }), sameOrigin: () => true, write: async (env, b) => { wrote = b; }, now: 0 });
  assert.equal(r.code, 200); assert.equal(wrote.paused, true); assert.equal(wrote.account, undefined);
  r = res(); await EP.handle({ method: 'POST', body: { settings: { dayStop: 2 } } }, r, { who: async () => ({ u: 'owner' }), sameOrigin: () => true, write: async () => {} }); assert.equal(r.code, 400);
  assert.equal(EP.liveView({ live: { account: '*1237653', risk: 0.01 } }).account, '…653');
});

test('wiring: the Worker routes it, /live serves the page, the Profile links it', () => {
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(rd('cloudflare/src/worker.mjs'), /'live-settings': liveSettings/);
  assert.match(rd('vercel.json'), /"source": "\/live"/); assert.match(rd('scripts/build.sh'), /live\.html/);
  assert.match(rd('market-structure.html'), /href="\/live"/);
  const page = rd('live.html'); assert.match(page, /\/api\/live-settings/); assert.deepEqual(page.split('\n').filter(line=>line.includes('localStorage.setItem')).map(line=>line.trim()),[
    "localStorage.setItem('live:budget:'+key,JSON.stringify(limits));",
    "if(label)localStorage.setItem('cp:label:'+key+':',label);"
  ], 'only personal limits and labels may be saved on the device');
  // 4 Dec 2026: the page shows the Nasdaq and breakout live jobs' trades too (before, only the Profile card did)
  for (const f of ['live/account.json', 'live/obsidian.json', 'live/nq.json', 'live/vb.json']) assert.ok(page.includes(`cdata('${f}')`), f);
  assert.match(page, /id="jb-list"/); assert.match(page, /renderJobs\(\)/);
});

test('the Live page writes times in words and UTC, markets by name, and the stop-for-good tile without a negative "room" (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  const i = page.indexOf('// @live-words ('), j = page.indexOf('// @live-words end'); assert.ok(i > 0 && j > i, 'the words block');
  const money = (v) => (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(2);
  const W = new Function('money', page.slice(i, j) + '; return { stamp, clock, words, mkt, cut, lineTile };')(money);
  const Y = new Date().getUTCFullYear();   // this year's dates drop the year (6 Dec 2026: "4 Dec, 20:45 UTC"); another year keeps it
  assert.equal(W.stamp(Date.UTC(Y, 11, 4, 20, 45, 8)), '4 Dec, 20:45 UTC'); assert.equal(W.stamp(Date.UTC(Y - 1, 11, 1, 15, 30, 35)), '1 Dec ' + (Y - 1) + ', 15:30 UTC');
  assert.equal(W.stamp(undefined), ''); assert.equal(W.stamp('soon'), ''); assert.equal(W.clock(Date.UTC(2026, 11, 6, 9, 5)), '09:05 UTC');
  assert.equal(W.words('skip: stopped for good on ' + (Y - 1) + '-12-01T15:30:35.000Z: the balance 4.11'), 'skip: stopped for good on 1 Dec ' + (Y - 1) + ', 15:30 UTC: the balance $4.11'); assert.equal(W.words('gold: the trade would risk 24.11, over 2.5 % of the balance'), 'gold: the trade would risk $24.11, over 2.5 % of the balance');
  assert.equal(W.words('day 2026-12-01 only'), 'day 2026-12-01 only'); assert.equal(W.words(null), '');
  assert.equal(W.mkt('usdcad', { usdcad: 'USD/CAD' }), 'USD/CAD'); assert.equal(W.mkt('xau'), 'Gold'); assert.equal(W.mkt('eurgbp'), 'eurgbp');
  assert.equal(W.cut('short', 72), 'short'); const c = W.cut('a reason that is long enough to be cut somewhere in the middle of its words, really', 40); assert.ok(c.length <= 41 && c.endsWith('…') && !/\s…$/.test(c), c);
  assert.deepEqual(W.lineTile(1.1, 600), ['Under the $600.00 stop by', '$598.90', 'dn']); assert.deepEqual(W.lineTile(700, 600), ['Room before the $600.00 stop', '$100.00', 'warn']);
  assert.deepEqual(W.lineTile(2000, 600), ['Room before the $600.00 stop', '$1400.00', '']); assert.equal(W.lineTile(100, null)[1], 'No stop set');
  assert.doesNotMatch(page, /\)\.toLocale(String|TimeString|DateString)\(\)/, 'no time in the browser\'s own order');
  assert.doesNotMatch(page, /esc\(t\.market \|\| ''\)/); assert.doesNotMatch(page, /String\(t\.why\)\.slice/);
  assert.match(page, /'Rule ' \+ k/, 'a rule with no description reads "Rule <id>", without a dangling "·"');
  // a phone's header keeps the site switch (it was hidden under 761 px, the logo the only way out)
  assert.doesNotMatch(page, /\.hdr-sw \{ display: none/); assert.match(page, /@media \(max-width: 760px\) \{ \.top \.crumb, \.top \.brand\.here, \.top \.when, \.top #refresh \.btn-t \{ display: none; \} html:root body \.top \.hdr-sw a\.hdr-lv\.on\[aria-current\] \{ display: none !important; \} \}/); assert.match(page, /id=\"refresh\" type=\"button\" aria-label=\"Refresh the live account\"><svg/, 'the icon stays when the word gives way');
});

// 6 Dec 2026: no Obsidian rule's description is written in a page or asset (CLAUDE.md "Obsidian: trades only"). The old table's
// descriptions are read from the git history of the block that held them (never written here); a shallow clone has no history,
// and then only the structural checks run.
function oldRuleDescriptions() {
  const { execFileSync } = require('node:child_process'); const git = (...a) => { try { return execFileSync('git', a, { cwd: new URL('..', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return ''; } };
  const found = new Set();
  for (const sha of git('log', '--all', '-S', 'var RULE_NAME', '--format=%H', '--', 'live.html').split(/\s+/).filter(Boolean))
    for (const rev of [sha, sha + '^']) { const m = /var RULE_NAME = \{([\s\S]*?)\};/.exec(git('show', rev + ':live.html')); if (m) for (const x of m[1].matchAll(/\b\w+: '([^']{6,})'/g)) found.add(x[1]); }
  return [...found];
}
function textFiles(dir, out = []) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) textFiles(f, out); else if (/\.(html|js|mjs|css|json|webmanifest|txt|md)$/.test(e.name)) out.push(f); } return out; }

test('the Live page carries no rule description: it reads them at run time from the owner-only desk file', (t) => {
  const root = fileURLToPath(new URL('..', import.meta.url)), page = fs.readFileSync(path.join(root, 'live.html'), 'utf8'), built = fs.readFileSync(path.join(root, 'out/live.html'), 'utf8');
  for (const p of [page, built]) { assert.doesNotMatch(p, /RULE_NAME/); assert.doesNotMatch(p, /\b[a-z]\d{1,2}: '[^']*\b[MH]\d{1,2}\b/, 'no id → timeframe description table'); }
  const old = oldRuleDescriptions();
  if (!old.length) t.diagnostic('no history of the old table in this clone: the structural checks ran alone');
  else { const files = [path.join(root, 'live.html'), ...textFiles(path.join(root, 'assets')), ...textFiles(path.join(root, 'out'))], hits = [];
    for (const f of files) { const s = fs.readFileSync(f, 'utf8'); old.forEach((n, i) => { if (s.includes(n)) hits.push(path.relative(root, f) + ' holds old description #' + (i + 1)); }); }
    assert.deepEqual(hits, [], 'an old rule description is back in a page or asset'); }
  // the run-time reader: descriptions come from obsidian/desk.json as the owner reads it; a member's cut file (trades: true) has none
  const i = page.indexOf('// @live-words ('), j = page.indexOf('// @live-words end'), a = page.indexOf('  var NAMES = {};'), b = page.indexOf('  function cells(');
  assert.ok(i > 0 && j > i && a > 0 && b > a);
  const R = new Function('money', page.slice(i, j) + page.slice(a, b).replace('var NAMES = {};', 'var NAMES = {}, S = {}; var cdata;') + '; return { names, rname, set: (n) => { NAMES = n; } };')((v) => '$' + v);
  const owner = { records: [{ kind: 'obsidian-x1', label: 'older words' }, { kind: 'obsidian-x1', label: 'Newest words for x1' }, { kind: 'obsidian-x2' }] };
  assert.deepEqual(R.names(owner), { x1: 'Newest words for x1' }, 'the newest record\'s description, ids without one left out');
  assert.deepEqual(R.names({ trades: true, records: [{ kind: 'obsidian-x1', label: 'should never be read' }] }), {}, 'a cut file gives nothing');
  assert.deepEqual(R.names(null), {});
  R.set({ x1: 'Newest words for x1' }); assert.equal(R.rname('x1'), 'x1 · Newest words for x1'); assert.equal(R.rname('x9'), 'Rule x9');
  assert.match(page, /cdata\('obsidian\/desk\.json'\)/);
});

test('the Live page draws before the rules\' descriptions arrive, swaps them in, and keeps them for the tab', async () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  // the live files are not held up by the 2 MB file: it is read after the first draw, never inside the Promise.all
  const all = page.slice(page.indexOf("return Promise.all([cdata('live/account.json')"));
  assert.ok(all.length > 0);
  assert.doesNotMatch(all.slice(0, all.indexOf(']).then(')), /loadNames/, 'the live files wait for nothing else');
  assert.match(all.slice(0, all.indexOf('.catch(')), /renderStats\(\);[^]*loadNames\(\); \}\);/, 'the names are fetched after the page is drawn');
  // behaviour: the map is put into every [data-rn] in place, stored in sessionStorage, and a second load reads nothing
  const i = page.indexOf('// @live-words ('), j = page.indexOf('// @live-words end'), a = page.indexOf('  var NAMES = {};'), b = page.indexOf('  function cells('),
    c = page.indexOf("  var NK = 'mxLiveRuleNames';"), d = page.indexOf('\n  }\n', c) + 4;
  assert.ok(i > 0 && j > i && a > 0 && b > a && c > b && d > c);
  const make = (store, file) => { let reads = 0; const el = (k) => ({ k, textContent: 'Rule ' + k, getAttribute: () => k, closest: () => (el.td = { title: '' }) });
    const spans = [el('x1'), el('x9')];
    const doc = { querySelectorAll: (q) => (q === '[data-rn]' ? spans : []) };
    const R = new Function('money', 'document', 'sessionStorage', 'cdata', 'esc',
      page.slice(i, j) + page.slice(a, b).replace('var NAMES = {};', 'var NAMES = {}, S = {};') + page.slice(c, d) + '; return { rn, loadNames, S };')(
      (v) => '$' + v, doc, store, (f) => { reads++; return Promise.resolve(file); }, (x) => String(x));
    return { R, spans, reads: () => reads }; };
  const mem = {}, store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  const owner = { records: [{ kind: 'obsidian-x1', label: 'Words for x1' }] };
  const A = make(store, owner);
  assert.equal(A.R.rn('x1'), '<span data-rn="x1">Rule x1</span>', 'drawn with the neutral label first');
  await A.R.loadNames();
  assert.equal(A.reads(), 1); assert.equal(A.spans[0].textContent, 'x1 · Words for x1'); assert.equal(A.spans[1].textContent, 'Rule x9', 'an id without a description keeps its neutral label');
  assert.deepEqual(JSON.parse(mem.mxLiveRuleNames), { x1: 'Words for x1' });
  const B = make(store, owner); await B.R.loadNames();
  assert.equal(B.reads(), 0, 'a reload in the same tab reads the stored map, not the file'); assert.equal(B.spans[0].textContent, 'x1 · Words for x1');
  // storage that throws (private window, blocked site data) and a member's cut file: the page keeps its neutral labels
  const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  const C = make(bad, owner); await C.R.loadNames(); assert.equal(C.spans[0].textContent, 'x1 · Words for x1');
  const D = make(bad, { trades: true, records: [{ kind: 'obsidian-x1', label: 'never read' }] }); await D.R.loadNames();
  assert.equal(D.spans[0].textContent, 'Rule x1'); assert.equal(D.R.S.names, null, 'tried again at the next refresh');
});

test('the Live page on a phone: tables as rows of label / value, and words where the day has no first balance yet', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  assert.match(page, /@media \(max-width: 640px\) \{\s*\.tw table\.has-h, \.tw table\.has-h tbody, \.tw table\.has-h tr \{ display: block; \}/);
  assert.match(page, /\.tw table\.has-h td::before \{ content: attr\(data-l\);/);
  assert.match(page, /\['st-pos', 'sx-rules', 'tr-list', 'jb-list'\]\.forEach\(function \(id\) \{ var t = \$\(id\); if \(t\) new MutationObserver/);
  assert.match(page, /\['Today', A && dayStart \? money\(bal - dayStart\) : 'Not yet'/);
  assert.match(page, /Waits for the UTC day/);
});

test('the Live page on a phone shows the newest 10 orders and job trades, with a button for the rest', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  const a = page.indexOf('  var MORE = {}'), b = page.indexOf('  function loadNames() {');
  assert.ok(a > 0 && b > a);
  // a stub table of n data rows under a header, inside its .tw wrapper
  const mk = (n) => { const cls = new Set(), kids = []; const w = { parentNode: { insertBefore: (el) => { kids.push(el); w.nextElementSibling = el; } }, nextElementSibling: null };
    const t = { rows: { length: n + 1 }, parentNode: w, classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), has: (c) => cls.has(c) }, scrollIntoView() {} }; return { t, kids, cls }; };
  const doc = { createElement: () => ({ classList: { contains: (c) => c === 'more' }, setAttribute(k, v) { this[k] = v; } }) };
  const run = (n) => { const x = mk(n); const capRows = new Function('$', 'document', page.slice(a, b) + '; return capRows;')(() => x.t, doc); capRows('tr-list', 'orders'); return { ...x, capRows }; };
  const big = run(89);
  assert.ok(big.cls.has('cap')); assert.equal(big.kids.length, 1); assert.equal(big.kids[0].textContent, 'Show all 89 orders'); assert.equal(big.kids[0].hidden, false);
  big.kids[0].onclick(); assert.ok(!big.cls.has('cap')); assert.equal(big.kids[0].textContent, 'Show the newest 10 orders'); assert.equal(big.kids[0]['aria-expanded'], 'true');
  big.capRows('tr-list', 'orders'); assert.ok(!big.cls.has('cap'), 'a refresh keeps the list open'); assert.equal(big.kids.length, 1, 'one button, not one a refresh');
  const small = run(4); assert.ok(!small.cls.has('cap')); assert.equal(small.kids[0].hidden, true);
  assert.match(page, /\.tw table\.cap tr:nth-child\(n\+12\) \{ display: none; \}/);
  assert.match(page, /@media \(min-width: 641px\) \{ \.btn\.more \{ display: none; \} \}/);
  assert.match(page, /capRows\('tr-list', 'orders'\)/); assert.match(page, /capRows\('jb-list', 'trades'\);/);
});

test('the Live page: an order or job day that never reached the broker is one line with its reason; filled orders keep Risk and Result', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  // the order list: no risk, no position and no result -> one line (time, rule, market, side, the status in words, the reason)
  assert.match(page, /if \(!c && !t\.riskShare && !t\.positionId\) \{ var why = t\.why \? words\(t\.why\) : '';\s*return '<tr class="sk"><td colspan="7"/);
  assert.match(page, /esc\(SKW\[t\.status\] \|\| t\.status \|\| 'Not sent'\)/); assert.match(page, /SKW = \{ skip: 'Skipped', error: 'Error', sending: 'Sending' \}/);
  // a filled order keeps its seven cells, Risk and Result, and its status in words
  assert.match(page, /esc\(STW\[t\.status\] \|\| t\.status \|\| ''\)/); assert.match(page, /'closed-broker': 'Closed at the broker'/);
  assert.match(page, /'<\/td><td>' \+ \(t\.riskShare \? pct\(t\.riskShare\) : 'Not recorded'\) \+ '<\/td><td class="' \+ \(c \? cls\(c\.net\) : t\.net != null \? cls\(t\.net\) : ''\)/);
  // the jobs list: a day with no fill, no stop and no result -> one line
  assert.match(page, /if \(t\.fill == null && t\.R == null && t\.stop == null\) \{ var why = t\.why \? words\(t\.why\) : '';\s*return '<tr class="sk"><td colspan="6"/);
  // on a phone the one line stands as text, with no "Seen" label in front
  assert.match(page, /\.tw table\.has-h tr\.sk td::before \{ content: none; \}/);
  // the page still reads only the live files and the owner's selected desk files, through /cdata
  const reads = [...new Set([...page.matchAll(/cdata\('([^']+)'/g)].map((m) => m[1]))].sort();
  assert.deepEqual(reads, ['live/', 'live/account.json', 'live/nq.json', 'live/obsidian.json', 'live/vb.json', 'obsidian/desk.json', 'obsidian/v2.json']);
});

test('the Live page: the account at a glance, the bot, today, open positions and the last fill, in words and with no ids', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  assert.match(page, /<section class="live-group" id="live-overview"[\s\S]*?<dl class="glance" id="glance" aria-label="Existing real-money account at a glance"><\/dl>/);
  assert.match(page, /aria-label="Obsidian V3 automatic orders are off"/);
  const a = page.indexOf('  function ago(ms)'), b = page.indexOf('  function renderGlance(');
  assert.ok(a > 0 && b > a);
  const money = (v) => (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(2);
  const f = new Function('money', 'tsOf', 'S', page.slice(a, b) + '; return { ago, botState, lastFill };');
  const S = { live: { trades: [{ positionId: 9, openedAt: '2026-12-05T10:00:00Z' }, { status: 'skip', seenAt: '2026-12-06T10:00:00Z' }] }, nq: { trades: [{ fill: 1, openedAt: '2026-12-04T10:00:00Z' }] } };
  const g = f(money, (x) => Date.parse(x), S);
  assert.equal(g.lastFill(), Date.parse('2026-12-05T10:00:00Z'), 'a skipped order is not a fill');
  const now = Date.now();
  assert.equal(g.ago(now), 'just now'); assert.equal(g.ago(now - 5 * 60000), '5 min ago'); assert.equal(g.ago(now - 3 * 3600000), '3 h ago'); assert.equal(g.ago(now - 5 * 86400000), '5 days ago');
  assert.equal(g.botState({ on: false }, 900, 600)[0], 'Off');
  assert.equal(g.botState({ on: true, paused: true }, 900, 600)[0], 'Paused');
  assert.equal(g.botState({ on: true }, 1.1, 600)[0], 'Stopped');
  assert.equal(g.botState({ on: true }, 900, 600, 950)[0], 'Stopped for today');
  assert.deepEqual(g.botState({ on: true }, 900, 600, 800).slice(0, 2), ['Trading', 'on']);
  // the strip says words and numbers only: no rule id, account number or position id goes into it
  const r = page.slice(b, page.indexOf('  function renderState()'));
  assert.doesNotMatch(r, /positionId|accountId|\.rule\b|\.id\b|\.login/);
  assert.match(r, /\['Live runner', b\[0\]/); assert.match(r, /\['Today', /); assert.match(r, /\['Open', /); assert.match(r, /\['Last fill', /);
  assert.match(page, /\.glance \{ display: grid; grid-template-columns: 1fr 1fr; \}/, 'two columns on a phone, above the fold');
});

test('the Live page in words: no lone dash in a card, this year\'s dates without the year, the bot\'s amounts in dollars', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  // the only "—" left are the money / percent fallbacks of a missing number
  assert.equal((page.match(/'—'/g) || []).length, 2);
  for (const w of ["esc(p.target || 'None')", "'Not recorded'", "money(c.net) : t.net", "t.fill : 'No fill'", "t.stop : 'None'", "'None yet'", "rr(dk, 'Not on the desk')", "rr(gp, 'Not measured')", "'No stop set'"]) assert.ok(page.includes(w), w);
  assert.match(page, /\(d\.getUTCFullYear\(\) === new Date\(\)\.getUTCFullYear\(\) \? '' : ' ' \+ d\.getUTCFullYear\(\)\)/);
  assert.match(page, /\.replace\(\/\\b\(risk\|balance\) \(\\d\+\(\?:\\\.\\d\+\)\?\)\\b\(\?! \?%\)\/g/);
});

test('Obsidian V3 on Live labels the permissions reported for connected accounts', async () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  const begin = page.indexOf('<section id="v3-live" class="card" aria-labelledby="v3-live-t">');
  const card = page.slice(begin, page.indexOf('</section>',begin));
  assert.match(card, /id="v3-ct-connect"/);
  assert.match(card, /Connecting does not turn on Obsidian/);
  assert.doesNotMatch(card, /id="v3-demo-submit"/);
  assert.match(card, /id="v3-ct-status" role="status"/);
  const code = page.slice(page.indexOf('  var checkingLinks ='), page.indexOf("  $('v3-ct-connect').onclick"))+';return checkV3Account;';
  const fields = { 'v3-ct-connect': {}, 'v3-ct-status': {}, 'live-directory-status': {} };
  const listed = [];
  let calls = 0, body = null;
  let reply = { ok: true, json: async () => ({ state: 'verified', live: 1, demo: 2, accounts: [{ kind:'live' }], token: 'secret' }) };
  const check = new Function('$', 'fetch', 'setLinkedAccounts', code)(id => fields[id], async (url, options) => { calls++; assert.equal(url, '/api/ctrader-link'); assert.equal(options.credentials, 'same-origin'); body = JSON.parse(options.body); return reply; }, accounts => listed.push(accounts));
  assert.equal(calls, 0);
  await Promise.all([check(), check()]);
  assert.equal(calls, 1);
  assert.deepEqual(body, { action: 'obsidian-v3-check' });
  assert.equal(fields['v3-ct-status'].textContent, 'Verified: 1 live, 2 demo. Current connection can only display stats. Reconnect to grant trading access.');
  reply = { ok: false }; await check();
  assert.match(fields['v3-ct-status'].textContent, /Could not verify/);
  assert.match(fields['live-directory-status'].textContent, /Could not refresh/);
  assert.deepEqual(listed, [[{kind:'live'}]], 'transient errors do not erase existing accounts');
  assert.equal(fields['v3-ct-connect'].disabled, false);
});

test('Live strategy review switches paper datasets without touching the live runner', async () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  const code = page.slice(page.indexOf('  var obsChoice ='), page.indexOf('  var ctReturn ='));
  const fields = { 'review-open':{}, 'live-obs-strategy': { value: 'v2' }, 'live-obs-status': {} }, saved = new Map();
  const calls = []; let resolveFirst;
  const cdata = path => { calls.push(path);
    return calls.length===1 ? new Promise(r => { resolveFirst = r; }) : Promise.resolve({ records: [{ endT: 100 }, { endT: null }] }); };
  const select = new Function('$', 'sessionStorage', 'cdata', code + ';return selectObsidian;')(id => fields[id],
    { setItem: (a, b) => saved.set(a, b), getItem: a => saved.get(a) }, cdata);
  const pending = select(true);
  fields['live-obs-strategy'].value = 'v2'; await select(true);
  assert.match(fields['live-obs-status'].textContent, /V2 · 1 closed paper trades/);
  resolveFirst({ records: [] }); await pending;
  assert.match(fields['live-obs-status'].textContent, /V2 · 1 closed paper trades/);
  fields['live-obs-strategy'].value = 'original'; await select(true);
  assert.match(fields['live-obs-status'].textContent, /Nothing was changed/);
  assert.deepEqual(calls, ['obsidian/v2.json', 'obsidian/v2.json']);
  assert.ok(fields['review-open'].hidden);
  for(const key of ['x','y']) {fields['live-obs-strategy'].value=key;await select(false);assert.equal(fields['review-open'].hidden,false);}
  assert.equal(saved.get('mxLiveObsidianReview'), 'original');
});

test('Live demo test has explicit review then submission with the server-signed ticket', async () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8'), code = page.slice(page.indexOf('  var demoTicket ='), page.indexOf('  var loadedLinks ='));
  const fields = Object.fromEntries(['v3-demo-submit','v3-demo-status','v3-demo-review','v3-ct-connect','v3-demo-symbol','v3-demo-side','v3-linked-account'].map(k => [k, {}]));
  fields['v3-demo-symbol'].value = 'BTCUSD'; fields['v3-demo-side'].value = 'sell'; const hits = [];
  new Function('$', 'fetch', 'ctReturn', 'location', 'selectedLinkedDemo', code)(id => fields[id], async (_url, opt) => {
    const b = JSON.parse(opt.body); hits.push(b);
    return { ok: true, json: async () => b.action === 'obsidian-demo-prepare' ? { state: 'review', ticket: 'signed-ticket', tail: '1234' } : { state: 'open' } };
  }, null, {}, ()=>'approved-demo-key');
  await fields['v3-demo-submit'].onclick(); assert.equal(hits.length, 0);
  await fields['v3-demo-review'].onclick();
  assert.match(fields['v3-demo-status'].textContent, /DEMO ONLY: SELL BTCUSD/);
  fields['v3-demo-symbol'].value = 'EURUSD'; fields['v3-demo-symbol'].onchange();
  await fields['v3-demo-submit'].onclick(); assert.equal(hits.length, 1);
  await fields['v3-demo-review'].onclick();
  await fields['v3-demo-submit'].onclick();
  assert.deepEqual(hits, [
    { action: 'obsidian-demo-prepare', account:'approved-demo-key', symbol: 'BTCUSD', side: 'sell' },
    { action: 'obsidian-demo-prepare', account:'approved-demo-key', symbol: 'EURUSD', side: 'sell' },
    { action: 'obsidian-demo-submit', account:'approved-demo-key', ticket: 'signed-ticket' }
  ]);
  assert.match(fields['v3-demo-status'].textContent, /open with its stop/);
});


test('the Live jump menu matches five ordered sections and keeps demo controls apart from real risk and history', () => {
  const page = fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  const nav = page.match(/<nav class="live-jump"[^>]*>([\s\S]+?)<\/nav>/)[1];
  const ids=[...nav.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(ids,['live-overview','live-setup','live-risk','live-journal','live-history']);
  const starts=ids.map(id=>page.indexOf('<section class="live-group" id="'+id+'"'));
  assert.ok(starts.every((a,i)=>a>0&&(!i||a>starts[i-1])));
  const ranges=starts.map((a,i)=>page.slice(a,starts[i+1]));
  assert.match(ranges[0],/id="st-pos"/);
  assert.match(ranges[1],/id="v3-linked-account"[\s\S]+id="live-obs-strategy"[\s\S]+id="v3-demo-test"/);
  assert.doesNotMatch(ranges[1],/id="(pause|save)"/);
  assert.match(ranges[2],/id="pause"[\s\S]+id="save"[\s\S]+id="ru-list"/);
  assert.match(ranges[3],/id="live-journal-account"[\s\S]+id="v-journal"/);
  assert.doesNotMatch(ranges[3],/id="(?:v3-ct-connect|v3-demo-submit|pause|save)"/);
  assert.match(ranges[4],/id="sx-eq"[\s\S]+id="tr-list"[\s\S]+id="jb-list"/);
  const markup=page.slice(page.indexOf('<main'),page.indexOf('</main>'));
  for(const id of ['v3-live','v3-linked-account','v3-ct-connect','live-obs-strategy','v3-demo-submit','pause','save','st-pos','sx-eq','tr-list'])
    assert.equal(markup.split('id="'+id+'"').length,2,id+' stays unique');
});


test('Live shows one area, respects history and cTrader return, and preserves unsaved controls', () => {
  const page = fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  const code = page.slice(page.indexOf("  var liveAreas ="),page.indexOf("  var liveNav ="));
  const ids=['live-overview','live-setup','live-risk','live-journal','live-history'];
  const fields=Object.fromEntries([...ids,'app','v3-live','ct-form'].map(id=>[id,{hidden:false,focus(){this.focused=true},scrollIntoView(){this.scrolled=true}}]));
  fields['ct-form'].value='unsaved draft';
  const links=Object.fromEntries(ids.map(id=>[id,{attrs:{},setAttribute(name,val){this.attrs[name]=val},removeAttribute(name){delete this.attrs[name]}}]));
  const S={},f=new Function('S','$','document','function closeReview(){};'+code+';return {showLiveArea,enterLiveArea};')(S,id=>fields[id],
    {querySelector:q=>links[q.match(/#(live-[a-z]+)/)[1]]});
  const active=()=>ids.filter(id=>!fields[id].hidden);
  f.showLiveArea(''); assert.deepEqual(active(),['live-overview']);
  f.enterLiveArea('#live-risk',true); assert.deepEqual(active(),['live-risk']); assert.ok(fields['live-risk'].focused);
  f.enterLiveArea('#v3-live',true); assert.deepEqual(active(),['live-setup']); assert.ok(fields['v3-live'].scrolled);
  assert.equal(links['live-setup'].attrs['aria-current'],'location'); assert.deepEqual(links['live-risk'].attrs,{});
  f.showLiveArea('#live-history'); assert.deepEqual(active(),['live-history']);
  f.showLiveArea('#live-risk'); assert.equal(fields['ct-form'].value,'unsaved draft');
  S.own=true; for (const h of ['#live-risk','#live-history']) { f.showLiveArea(h); assert.deepEqual(active(),['live-overview'],'full access, not the owner: '+h+' is the owner\'s account'); } S.own=false; f.showLiveArea('#live-risk');
  f.showLiveArea('#invalid'); assert.deepEqual(active(),['live-overview']);
});


test('the console skin is limited to Live and visually separates demo from real-money controls', () => {
  const page = fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  const css=page.match(/<style id="live-console-skin">([\s\S]+?)<\/style>/)[1];
  assert.match(page,/<body class="live-console">/);
  assert.match(css,/html\[data-theme="light"\] \.live-console/);
  assert.match(css,/\.live-console \.live-jump a\[aria-current="location"\]/);
  assert.match(css,/@media\(max-width:760px\) \{/);
  assert.match(page,/class="live-chip live-demo-chip">Demo only</);
  assert.match(page,/class="live-chip live-risk-chip">Real money</);
});

test('the trading workspace keeps account, paper, demo and V3 controls distinct', () => {
  const page=fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  assert.match(page, /<div class="live-workspace">\s*<aside class="live-rail"/);
  assert.match(page, /id="live-positions-t">Open positions/);
  const a=page.indexOf('<section class="live-group" id="live-setup"'),z=page.indexOf('<section class="live-group" id="live-risk"');
  const account=page.slice(a,z);
  assert.match(account, /Connected accounts[\s\S]+permission to read account data and place orders[\s\S]+Strategy review[\s\S]+Manual order test[\s\S]+Demo only/);
  assert.doesNotMatch(account,/id="(?:pause|save)"/);
  assert.match(page, /#v3-demo-submit\[hidden\] \{ display:none !important; \}/);
  assert.match(page, /aria-label="Obsidian V3 automatic orders are off"/);
  assert.match(page, /existing real-money account at a glance/i);
});

test('the account overview is read-only and guards account changes against stale responses', () => {
  const page=fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  const view=page.slice(page.indexOf('  async function viewLinkedAccount'),page.indexOf('  function setLinkedAccounts'));
  assert.match(view, /linkedViewController\.abort\(\)/);
  assert.match(view, /seq !== linkedViewRequest \|\| select\.value !== key/);
  assert.match(view, /action:'obsidian-v3-account',account:key/);
  assert.doesNotMatch(view, /obsidian-demo-submit|trade-box/);
  assert.match(page, /id="linked-position-table"/);
  assert.match(page, /id="linked-close-table"/);
  assert.match(page, /Cumulative closed P&amp;L/);
});


test('account switches and Stop All cover V3 and the Original and protect real-money confirmation', () => {
  const page=fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  assert.match(page,/id="v3-stop-all" type="button">Stop all 3 strategies/);
  assert.match(page,/The Stop button blocks new orders of all three on every account here/);
  const block=page.slice(page.indexOf('  async function changeV3Switch'),page.indexOf('  function setLinkedAccounts'));
  assert.match(block,/epoch=autoState\.epoch/);
  assert.match(block,/Turn on real-money V3 orders\?/);
  assert.match(block,/confirmation:enable\?\(account\.kind==='live'\?'LIVE':'DEMO'\)/);
  assert.match(block,/v3SwitchCall\('obsidian-auto-stop-all',\{\}\)/);
  assert.doesNotMatch(block,/obsidian-demo-submit|api\/live-settings/);
});

test('the main Live Connect button only follows the cTrader trading consent URL', async () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  const code = page.slice(page.indexOf("  $('v3-ct-connect').onclick"), page.indexOf('  var obsChoice ='));
  const fields = { 'v3-ct-connect':{}, 'v3-ct-status':{} }, destinations = [], calls = [];
  const root = 'https://id.ctrader.com/my/settings/openapi/grantingaccess/';
  let url = root + '?scope=accounts';
  new Function('$','fetch','location',code)(id=>fields[id], async (p, options)=>{
    calls.push([p,JSON.parse(options.body)]);
    return {ok:true,json:async()=>({url})};
  }, {assign: u=>destinations.push(u)});
  await fields['v3-ct-connect'].onclick();
  assert.equal(destinations.length,0);
  url = root + '?scope=trading';
  await fields['v3-ct-connect'].onclick();
  assert.deepEqual(destinations,[url]);
  assert.deepEqual(calls,Array(2).fill(['/api/ctrader-link',{action:'obsidian-v3-connect'}]));
});

test('the Overview draws an open position from its stop to its target, and never hides a missing stop', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  const at = page.indexOf('  function positionItem('), src = page.slice(at, page.indexOf('  // Draws a list of positions once', at));
  const item = new Function('esc', src + '; return positionItem;')(String), signed = n => ({ net: n > 0 ? 'up' : 'dn', text: String(n) });
  const buy = item({ symbol: 'XAUUSD', side: 'buy', lots: 1, entry: 110, sl: 100, tp: 130, pnl: 5 }, signed);
  assert.match(buy, /--at:33\.3%/); assert.match(buy, /Target · 2\.0R</);
  assert.match(item({ symbol: 'NAS100', side: 'sell', lots: 1, entry: 110, sl: 120, tp: 100, pnl: -5 }, signed), /--at:50\.0%/);
  const bare = item({ symbol: 'XAUUSD', side: 'buy', lots: 1, entry: 110, sl: null, tp: 130, pnl: 5 }, signed);
  assert.match(bare, /class="no-stop"><dt>Stop<\/dt><dd>No stop/); assert.doesNotMatch(bare, /pos-rail/);
  assert.doesNotMatch(item({ symbol: 'XAUUSD', side: 'buy', lots: 1, entry: 110, sl: 112, tp: 130, pnl: 5 }, signed), /pos-rail/, 'a stop already in profit draws no loss side');
  const now = o => item({ symbol: 'NAS100', side: 'sell', entry: 110, sl: 120, tp: 100, pnl: 1, ...o }, signed);
  assert.match(now({ price: 105 }), /--now:75\.0%/); assert.match(now({ price: 130 }), /--now:0\.0%/, 'beyond the stop stays on the bar'); assert.doesNotMatch(now({}), /--now/);
});

test('All accounts: demo and real money are never added together, and an unknown figure is never counted as zero', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8'), at = page.indexOf('  function groupsOf(');
  const F = new Function(page.slice(at, page.indexOf('  function paintAll()', at)) + '; return { groupsOf, totalOf, atStops };')();
  const a = (kind, currency, balance, o = {}) => ({ kind, currency, balance, positions: [], ...o });
  const g = F.groupsOf([a('demo', 'USD', 100), a('demo', 'USD', 50), a('live', 'USD', 10), a('demo', 'EUR', 7), a('live', 'USD', null), { kind: 'live', error: true }]);
  assert.deepEqual(g.map(x => [x.kind, x.currency, F.totalOf(x.list, y => y.balance)]), [['demo', 'USD', 150], ['live', 'USD', 10], ['demo', 'EUR', 7]]);
  assert.equal(F.totalOf([{ v: 1 }, { v: null }], x => x.v), null);
  assert.equal(F.atStops({ positions: [{ atStop: -5 }, { atStop: null }] }), null); assert.equal(F.atStops({ positions: [{ atStop: -5 }, { atStop: 2 }] }), -3);
  const key = new Function(page.slice(page.indexOf('  var SITE_KEY'), page.indexOf('  var chartLib')) + '; return siteKey;')();
  assert.deepEqual(['XAUUSD', 'XAUUSD.r', 'US100.cash', 'USTEC', 'NAS100', 'USDJPY', 'EURUSD.x', 'US30'].map(key), ['xau', 'xau', 'nas100', 'nas100', 'nas100', 'usdjpy', 'eurusd', 'us30']);
  assert.deepEqual(['US2000', 'GER40', 'UK100', 'JP225.cash', 'XTIUSD', 'XBRUSD', 'USDJPYm', 'XAUEUR', 'BTCUSD', 'APPLE'].map(key), ['us2000', 'de40', 'uk100', 'jp225', 'wtico', 'bco', 'usdjpy', 'xaueur', null, null], 'never another market\'s candles');
});

test('One table of broker names: Live, the Journal and X Charts read the same market from the same symbol', async () => {
  const { createRequire } = await import('node:module'), req = createRequire(import.meta.url), J = req('../assets/ms-tj.js'), C = req('../assets/cp-plus.js'), { SYM } = req('../api/_oanda.js');
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8'), src = page.slice(page.indexOf('  var SITE_KEY'), page.indexOf('  var chartLib'));
  const { siteKey, SITE_KEY } = new Function(src + '; return { siteKey, SITE_KEY };')(), names = [...Object.keys(SITE_KEY), 'eurusd', 'USDJPYm', 'US500.cash', 'GBPJPY.r', 'XAUUSDm', 'nothing'];
  for (const n of names) { const k = siteKey(n); assert.equal(J.mktOf(n), k, 'Journal: ' + n); assert.equal(C.marketOf(n, (x) => !!SYM[x]), k, 'X Charts: ' + n); if (k) assert.ok(SYM[k], n + ' has candles'); }
});

test('Live orders: a closed trade never reads "Not closed yet", and the waiting statuses are words', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  assert.match(page, /t\.net != null \? money\(t\.net\) : \/\^closed\/\.test\(t\.status\) \? 'Result not read yet' : 'Not closed yet'/);
  assert.match(page, /t\.status === 'closed' \? 'Result not read yet' : 'Not closed yet'/); assert.match(page, /sending: 'Sending', placing: 'Placing the order'/);
});

test('Account dashboard shows available drawdown without inferring missing P&L', () => {
  const page=fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  const fn=new Function(page.slice(page.indexOf('  function lossRoom('),page.indexOf('  function paintBudget('))+';return lossRoom;')();
  const at=new Date().toISOString();
  const j={at,balance:9960,equity:9950,floating:-10,historyComplete:true,closedCount:1,closes:[{net:-40,closedAt:at}]};
  assert.deepEqual(fn(j,1,9500),{start:10000,used:50,limit:100,room:50,closed:-40,floorLeft:450});
  assert.equal(fn({...j,historyComplete:false},1,null).room,null);
  assert.equal(fn({...j,at:'2020-01-01'},1,null).room,null);
  assert.equal(fn({...j,floating:null},1,null).room,null);
  assert.equal(fn({...j,floating:-200},1,9999).room,0);
  assert.equal(fn(j,1,9999).floorLeft,0);
  assert.equal(fn({...j,streamAt:at,streamNet:-60},1,9500).used,70);
  assert.equal(fn({...j,streamAt:at,streamNet:null},1,9500).room,null);
  assert.equal(fn(j,null,0).room,null);
});
test('Daily results count fills by UTC date and calculate closed drawdown from zero',()=>{
  const page=fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  const fn=new Function(page.slice(page.indexOf('  function accountPulse('),page.indexOf('  function drawProtection('))+';return accountPulse;')();
  const closes=[-50,100,-25,10].map((net,i)=>({net,closedAt:'2026-04-0'+Math.min(3,i+1)+'T10:00:00Z'}));
  const stats=fn({historyComplete:true,closedCount:4,closes});
  assert.equal(stats.dd,50);assert.equal(stats.below,15);assert.equal(stats.green,1);assert.equal(stats.red,2);
  assert.equal(fn({historyComplete:true,closedCount:5,closes}),null);
  const journal=page.slice(page.indexOf('<section class="live-group" id="live-journal"'),page.indexOf('<section class="live-group" id="live-history"'));
  assert.doesNotMatch(journal,/obsidian|paper-content|review-open/i);
  assert.ok(page.indexOf('id="paper-content"')>page.indexOf('id="live-setup"'));
  assert.ok(page.indexOf('id="paper-content"')<page.indexOf('id="live-risk"'));
});
