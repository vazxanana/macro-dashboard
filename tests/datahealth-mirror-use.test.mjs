// node --test tests/datahealth-mirror-use.test.mjs: the health check skips mirror files of accounts no longer used, and ages the
// cTrader account files in open-market minutes (council/datahealth.mjs, 6 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mirrorInUse, FILES } from '../council/datahealth.mjs';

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
