// node --test tests/astraea-more.test.mjs: the 18 rules and 13 questions of 22 Dec 2026.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const q = createRequire(import.meta.url), S = q('../assets/cp-strategy.js'), A = q('../assets/astraea-ask.js'), D = q('../assets/astraea-ask-deep.js');
const NEW = ['supertrend', 'keltner', 'squeeze', 'stoch', 'cci', 'adx', 'psar', 'ichimoku', 'heikin', 'inside', 'pin', 'nr', 'pullback', 'prevday', 'asia', 'stretch', 'momentum', 'soldiers'];
let z = 5, p = 2000; const r = () => (z = (z * 16807) % 2147483647) / 2147483647, B = [];
for (let i = 0; i < 4000; i++) { const o = p; p += (r() - 0.5) * 8; B.push({ time: 1767571200 + i * 3600, open: o, close: p, high: Math.max(o, p) + r() * 3, low: Math.min(o, p) - r() * 3 }); }

test('each new rule trades both ways, says why, keeps a stop, and is understood by its name', () => {
  for (const k of NEW) {
    const t = S.run(B, { rule: k, p: S.defaults(k) }).trades; assert.ok(t.some((x) => x.dir > 0) && t.some((x) => x.dir < 0), k);
    for (const x of t) { assert.ok(x.dir > 0 ? x.stop < x.entry : x.stop > x.entry, k + ' stop'); assert.ok(x.read && !/NaN|undefined|null/.test(x.read), k + ': ' + x.read); }
    assert.equal(A.parse('test ' + A.LABEL[k] + ' on gold 1h').set.rule, k);
  }
});
test('hand-made candles: inside bar, pin bar and the first break of the day', () => {
  const c = (time, open, high, low, close) => ({ time, open, high, low, close });
  assert.deepEqual(S.RULES.inside.sig([c(0, 5, 10, 0, 6), c(1, 5, 8, 3, 6), c(2, 6, 12, 5, 11)]), [0, 0, 1]);
  assert.deepEqual(S.RULES.pin.sig([c(0, 9, 10, 0, 9.5), c(1, 1, 10, 0, 0.5)], { k: 2 }), [1, -1]);
  const day = 86400; assert.deepEqual(S.RULES.prevday.sig([c(0, 5, 10, 1, 5), c(day, 5, 11, 5, 11), c(day + 60, 11, 13, 10, 12), c(day + 120, 5, 6, 0, 0.5)]), [0, 1, 0, -1]);
  assert.deepEqual(S.RULES.asia.sig([c(day, 5, 10, 1, 5), c(day + 7 * 3600, 5, 12, 5, 11), c(day + 8 * 3600, 11, 13, 10, 12)], { end: 7 }), [0, 1, 0]);
});
test('every new question is understood, answered in words, and its next steps can be read', () => {
  const run = Object.assign(S.run(B, S.cleanSpec({ rule: 'donch', p: { n: 20 } })), { bars: B, market: 'xau', frame: '1h' });
  for (const [ask, topic] of [['how much should i risk', 'kelly'], ['how long to recover from the drawdown', 'recovery'], ['how many trades reached 1R', 'reach'], ['is my stop too tight', 'mae'], ['how much profit did losers give back?', 'gave'], ['what happens after a loss', 'after'], ['what can i expect from the next 100 trades', 'forecast'], ['what losing streak should i expect?', 'worstrun'], ['how long until it is proven', 'proven'], ['does it do better in a quiet market?', 'regime'], ['does it work with the trend?', 'withtrend'], ['distribution of results', 'dist'], ['weekend trades', 'weekend']]) {
    const s = D.plan(ask, {})[0]; assert.equal(s.topic, topic, ask); const o = D.stat(topic, run, 3, s.v); assert.ok(o.text.length > 40 && !/NaN|undefined|Infinity/.test(o.text), ask + ': ' + o.text);
    for (const n of o.next) { const y = D.plan(n, { targetR: 2, riskPct: 1, stopK: 1.5, costPct: 5 }); assert.ok(y && y[0].kind !== 'blocked', n); }
  }
});
