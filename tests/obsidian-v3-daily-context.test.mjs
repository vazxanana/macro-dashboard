// node --test tests/obsidian-v3-daily-context.test.mjs: the V3 job brings its daily index candles up to date before it reads them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { refresh, DAY } from '../scripts/daily-cache.mjs';

const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the refresh runs on the job\'s own copy, before the files are read, and may fail without ending the job', () => {
  const y = rd('.github/workflows/obsidian-v3-demo.yml');
  const at = y.indexOf('node scripts/daily-cache.mjs v3-data nas100 spx500 || echo'), cp = y.indexOf('cp v3-data/research/daily/nas100.json');
  assert.ok(at > 0 && cp > at); assert.doesNotMatch(y, /git (-C \S+ )?push/);
  assert.match(rd('council/obsidian-v3-cloud-bootstrap.mjs'), /edge-daily\.at\(-1\)\[0\]>5\*86400/);   // the age check stays
});

test('Friday\'s stored rows get the days since; a day still open is left out; a failed read keeps the stored rows', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v3d-')), file = path.join(dir, 'nas100.json'), was = globalThis.fetch;
  t.after(() => { globalThis.fetch = was; fs.rmSync(dir, { recursive: true, force: true }); });
  const fri = Date.UTC(2026, 11, 18) / 1000, now = Date.UTC(2026, 11, 23, 4) / 1000;
  const bar = (time, live) => ({ time, open: 1, high: 2, low: 1, close: 2, volume: 5, ...(live ? { live: true } : {}) });
  const store = () => fs.writeFileSync(file, JSON.stringify({ rows: [[fri, 1, 2, 1, 2, 5]] })), last = () => JSON.parse(fs.readFileSync(file, 'utf8')).rows.at(-1)[0];
  store(); assert.ok(now - last() > 5 * DAY, 'the fault: too old on Wednesday');
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ bars: [bar(fri), bar(fri + 3 * DAY), bar(fri + 4 * DAY), bar(fri + 5 * DAY, true)] }) });
  assert.equal((await refresh(dir, 'nas100', 'http://x/md/bars', now)).status, 'ok'); assert.equal(last(), fri + 4 * DAY); assert.ok(now - last() <= 5 * DAY);
  store(); globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: 'no' }) });
  assert.equal((await refresh(dir, 'nas100', 'http://x/md/bars', now)).status, 'error'); assert.equal(last(), fri);
});

test('a refusal that passes is asked again; an unknown market is not; one that stays keeps the stored rows', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v3r-')), file = path.join(dir, 'spx500.json'), was = globalThis.fetch, wait = globalThis.setTimeout; let n = 0;
  t.after(() => { globalThis.fetch = was; globalThis.setTimeout = wait; fs.rmSync(dir, { recursive: true, force: true }); });
  globalThis.setTimeout = (f, ms, ...a) => wait(f, ms > 1000 && ms < 10000 ? 1 : ms, ...a);
  const day = Date.UTC(2026, 11, 18) / 1000, now = day + 7 * DAY, store = () => { n = 0; fs.writeFileSync(file, JSON.stringify({ rows: [[day, 1, 2, 1, 2, 5]] })); };
  const no = (error) => ({ ok: false, status: 502, json: async () => ({ error }) }), yes = { ok: true, json: async () => ({ bars: [{ time: day + 6 * DAY, open: 1, high: 2, low: 1, close: 2 }] }) };
  store(); globalThis.fetch = async () => (++n < 3 ? no('OANDA 401: Insufficient authorization') : yes);
  assert.equal((await refresh(dir, 'spx500', 'http://x/md/bars', now)).status, 'ok'); assert.equal(n, 3); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).rows.at(-1)[0], day + 6 * DAY);
  store(); globalThis.fetch = async () => { n++; return no('OANDA 401: Insufficient authorization'); };
  assert.equal((await refresh(dir, 'spx500', 'http://x/md/bars', now)).status, 'error'); assert.equal(n, 4); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).rows.length, 1);
  store(); globalThis.fetch = async () => { n++; return no('OANDA 400: Invalid instrument'); };
  assert.equal((await refresh(dir, 'spx500', 'http://x/md/bars', now)).status, 'error'); assert.equal(n, 1);
});
