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
  const page = rd('live.html'); assert.match(page, /\/api\/live-settings/); assert.ok(!/localStorage\.setItem/.test(page), 'nothing kept in the browser');
  // 4 Dec 2026: the page shows the Nasdaq and breakout live jobs' trades too (before, only the Profile card did)
  for (const f of ['live/account.json', 'live/obsidian.json', 'live/nq.json', 'live/vb.json']) assert.ok(page.includes(`cdata('${f}')`), f);
  assert.match(page, /id="jb-list"/); assert.match(page, /renderJobs\(\)/);
});

test('the Live page writes times in words and UTC, markets by name, and the stop-for-good tile without a negative "room" (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  const i = page.indexOf('// @live-words ('), j = page.indexOf('// @live-words end'); assert.ok(i > 0 && j > i, 'the words block');
  const money = (v) => (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(2);
  const W = new Function('money', page.slice(i, j) + '; return { stamp, clock, words, mkt, cut, lineTile };')(money);
  assert.equal(W.stamp(Date.UTC(2026, 11, 4, 20, 45, 8)), '4 Dec 2026, 20:45 UTC'); assert.equal(W.stamp('2026-12-01T15:30:35.000Z'), '1 Dec 2026, 15:30 UTC');
  assert.equal(W.stamp(undefined), ''); assert.equal(W.stamp('soon'), ''); assert.equal(W.clock(Date.UTC(2026, 11, 6, 9, 5)), '09:05 UTC');
  assert.equal(W.words('skip: stopped for good on 2026-12-01T15:30:35.000Z: the balance 4.11'), 'skip: stopped for good on 1 Dec 2026, 15:30 UTC: the balance 4.11');
  assert.equal(W.words('day 2026-12-01 only'), 'day 2026-12-01 only'); assert.equal(W.words(null), '');
  assert.equal(W.mkt('usdcad', { usdcad: 'USD/CAD' }), 'USD/CAD'); assert.equal(W.mkt('xau'), 'Gold'); assert.equal(W.mkt('eurgbp'), 'eurgbp');
  assert.equal(W.cut('short', 72), 'short'); const c = W.cut('a reason that is long enough to be cut somewhere in the middle of its words, really', 40); assert.ok(c.length <= 41 && c.endsWith('…') && !/\s…$/.test(c), c);
  assert.deepEqual(W.lineTile(1.1, 600), ['Under the $600.00 stop by', '$598.90', 'dn']); assert.deepEqual(W.lineTile(700, 600), ['Room before the $600.00 stop', '$100.00', 'warn']);
  assert.deepEqual(W.lineTile(2000, 600), ['Room before the $600.00 stop', '$1400.00', '']); assert.equal(W.lineTile(100, null)[1], '—');
  assert.doesNotMatch(page, /\)\.toLocale(String|TimeString|DateString)\(\)/, 'no time in the browser\'s own order');
  assert.doesNotMatch(page, /esc\(t\.market \|\| ''\)/); assert.doesNotMatch(page, /String\(t\.why\)\.slice/);
  assert.match(page, /esc\(k \+ \(RULE_NAME\[k\] \? ' · ' \+ RULE_NAME\[k\] : ''\)\)/, 'a rule with no name is shown without a dangling "·"');
  // a phone's header keeps the site switch (it was hidden under 761 px, the logo the only way out)
  assert.doesNotMatch(page, /\.hdr-sw \{ display: none/); assert.match(page, /@media \(max-width: 760px\) \{ \.top \.crumb, \.top \.brand\.here, \.top \.when, \.top #refresh \.btn-t \{ display: none; \} html:root body \.top \.hdr-sw a\.hdr-lv\.on\[aria-current\] \{ display: none !important; \} \}/); assert.match(page, /id=\"refresh\" type=\"button\" aria-label=\"Refresh the live account\"><svg/, 'the icon stays when the word gives way');
});
