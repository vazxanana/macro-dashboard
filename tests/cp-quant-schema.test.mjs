// node --test tests/cp-quant-schema.test.mjs: the Quant Lab draft schema (assets/cp-quant-schema.js, the owner's brief, section 4). A draft
// is checked strictly and rejected, never rewritten; a valid spec reads the same through the engine's cleanSpec. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), Q = req('../assets/cp-quant-schema.js'), S = req('../assets/cp-strategy.js');
const fixture = () => ({ version: 1, state: 'ready', kind: 'strategy', spec: { rule: 'cross', p: { fast: 9, slow: 21 }, side: 'long', atrN: 14, stopK: 1.5, targetR: 3, maxBars: 50, costPct: 5, oos: 30, riskPct: 0.25 }, assumptions: [], unsupported: [] });
const bad = (mut, re) => { const d = fixture(); mut(d); const r = Q.validateDraft(d, { engine: S }); assert.equal(r.ok, false, JSON.stringify(d)); if (re) assert.ok(r.errors.some((e) => re.test(e)), r.errors.join(' | ')); };

test('the brief\u2019s fixture (EMA 9/21 long, stop 1.5 ATR(14), 3R, 50 candles, 0.25 %, 5 % cost, 30 % unseen) is a valid ready draft', () => {
  const r = Q.validateDraft(fixture(), { engine: S }); assert.deepEqual(r, { ok: true, errors: [] });
  const t = Q.describe(fixture().spec); assert.match(t[0], /Buys only, when the 9-candle average crosses the 21-candle average/); assert.match(t[1], /Stop 1.5 x ATR\(14\).*target 3 R.*50 candles/);
});
test('the schema\u2019s rules are the engine\u2019s rules (no drift) and each limit sits inside what the engine accepts', () => {
  assert.deepEqual(Object.keys(Q.RULES).sort(), Object.keys(S.RULES).filter((k) => k !== 'signals').sort());
  for (const [rule, R] of Object.entries(Q.RULES)) { const eng = Object.fromEntries(S.RULES[rule].p.map(([k, , , mn, mx]) => [k, [mn, mx]]));
    assert.deepEqual(Object.keys(R.p).sort(), Object.keys(eng).sort(), rule);
    for (const [k, [mn, mx]] of Object.entries(R.p)) assert.ok(mn >= eng[k][0] && mx <= eng[k][1], `${rule}.${k}`); }
});
test('rejected, not rewritten: extra keys at any depth, prototype keys, numeric strings, non-finite numbers, nulls, missing inputs', () => {
  bad((d) => { d.spec.extra = 1; }, /spec.extra: not allowed/);
  bad((d) => { d.spec.p.extra = 1; }, /spec.p.extra: not allowed/);
  bad((d) => { d.note = 'x'; }, /draft.note: not allowed/);
  bad((d) => { d.spec.p = JSON.parse('{"fast":9,"slow":21,"__proto__":{"x":1}}'); }, /__proto__|not allowed/);
  bad((d) => { d.spec.stopK = '1.5'; }, /stopK: must be a number/);
  bad((d) => { d.spec.targetR = Infinity; }, /targetR: must be a number/);
  bad((d) => { d.spec.riskPct = null; }, /riskPct: must be a number/);
  bad((d) => { delete d.spec.p.slow; }, /spec.p.slow: missing/);
  bad((d) => { delete d.spec.maxBars; }, /spec.maxBars: missing/);
});
test('rejected: out-of-range values, fractional periods, fast not below slow, a rule outside the list, script signals', () => {
  bad((d) => { d.spec.riskPct = 6; }, /riskPct: must be from 0.1 to 5/);
  bad((d) => { d.spec.atrN = 14.5; }, /atrN: must be a whole number/);
  bad((d) => { d.spec.p.fast = 21; }, /fast must be below slow/);
  bad((d) => { d.spec.rule = 'signals'; }, /rule: one of/);
  bad((d) => { d.spec.rule = 'toString'; }, /rule: one of/);
  bad((d) => { d.spec.side = 'up'; }, /side: one of/);
  bad((d) => { d.version = 2; }, /version: must be 1/);
  bad((d) => { d.unsupported = ['session filter']; }, /nothing unsupported/);
});
test('clarify and unsupported branches carry no spec and must say what they ask or miss', () => {
  assert.equal(Q.validateDraft({ version: 1, state: 'clarify', questions: [{ ask: 'Body or wick for the engulf?', choices: ['Body', 'Wick'] }] }).ok, true);
  assert.equal(Q.validateDraft({ version: 1, state: 'clarify', questions: [] }).ok, false);
  assert.equal(Q.validateDraft({ version: 1, state: 'clarify', questions: [{ ask: 'x', choices: [] }], spec: {} }).ok, false, 'no spec on a question');
  assert.equal(Q.validateDraft({ version: 1, state: 'unsupported', missing: ['M1 engulf after an M5 engulf'] }).ok, true);
  assert.equal(Q.validateDraft({ version: 1, state: 'unsupported', missing: [] }).ok, false);
  assert.equal(Q.validateDraft({ version: 1, state: 'maybe' }).ok, false);
});
test('raw model text: a key given twice is refused (JSON.parse would keep the last silently); oversize and non-JSON are refused', () => {
  assert.equal(Q.parseRaw('{"version":1,"state":"ready","state":"clarify"}').ok, false);
  assert.match(Q.parseRaw('{"a":{"b":1,"b":2}}').errors[0], /"b" appears twice/);
  assert.equal(Q.parseRaw('{"a":{"b":1},"c":{"b":2}}').ok, true, 'the same key in two objects is fine');
  assert.equal(Q.parseRaw('{"a":"x: y","b":"\\"c\\":"}').ok, true, 'colons and quotes inside values are not keys');
  assert.equal(Q.parseRaw('x'.repeat(40000)).ok, false); assert.equal(Q.parseRaw('{oops').ok, false);
  assert.equal(Q.validateDraft(Q.parseRaw(JSON.stringify(fixture())).value, { engine: S }).ok, true);
});
test('the module calls no model, sends nothing and runs no code it is given', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../assets/cp-quant-schema.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|eval\(|new Function|importScripts|postMessage/);
});
