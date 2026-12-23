// node --test tests/datahealth-mirror-use.test.mjs: the health check skips mirror files of accounts no longer used, and ages the
// cTrader account files in open-market minutes (council/datahealth.mjs, 6 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mirrorInUse, mirrorFinished, checkFiles, FILES } from '../council/datahealth.mjs';

test('a mirror file is checked only while its account is in the account list', () => {
  const cfg = { mirrorAccounts: { council: '', ict: '10152144', shadow: '10152146' }, drain: ['10152145'] };
  assert.equal(mirrorInUse('mirror.json', cfg), true);
  assert.equal(mirrorInUse('mirror-10152144.json', cfg), true);
  assert.equal(mirrorInUse('mirror-10152145.json', cfg), true);   // drained: still manages its copies
  assert.equal(mirrorInUse('mirror-10152148.json', cfg), false);
  assert.equal(mirrorInUse('mirror-155.json', cfg), false);
  assert.equal(mirrorInUse('mirror-155.json', {}), true);         // no list read: everything is checked
  assert.equal(mirrorInUse('mirror-155.json'), false);            // the repository's own list
});

test('the cTrader account files are aged in open-market minutes', () => {
  for (const f of ['ctrader/account.json', 'ctrader/accounts.json']) assert.equal(FILES.find((s) => s.file === f).clock, 'cme');
});

test('a drained account that holds nothing is finished, not stale; one that holds a copy or an order is still checked', () => {
  const cfg = { mirrorAccounts: { ict: '10152144' }, drain: ['10152145'] }, done = { state: { map: { a: { status: 'closed at broker' } } } };
  assert.equal(mirrorFinished('mirror-10152145.json', done, cfg), true);
  assert.equal(mirrorFinished('mirror-10152145.json', { state: { map: { a: { status: 'open' } } } }, cfg), false);
  assert.equal(mirrorFinished('mirror-10152145.json', { state: { map: {}, orders: { o: {} } } }, cfg), false);
  assert.equal(mirrorFinished('mirror-10152145.json', {}, cfg), false);      // no state read: checked
  assert.equal(mirrorFinished('mirror-10152144.json', done, cfg), false);    // a book's own account
  assert.equal(mirrorFinished('mirror.json', done, cfg), false);
  const at = '2026-12-06T22:00:00Z', now = Date.parse('2026-12-23T09:00:00Z') / 1000, run = (st) => checkFiles({ list: (d) => (d === 'ctrader' ? ['mirror-10152145.json'] : []),
    text: (f) => (f === 'ctrader/mirror-10152145.json' ? JSON.stringify({ state: { lastRun: at, map: { a: { status: st } } } }) : null) }, now).files['ctrader/mirror-10152145.json'];
  assert.equal(run('closed at broker'), undefined); assert.equal(run('open').status, 'bad');
});
