// node --test tests/calendar-not-read.test.mjs: "no release" is said only after the calendar was read (23 Dec 2026)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const m = fs.readFileSync('assets/markets.js', 'utf8'), d = fs.readFileSync('macro-desk.html', 'utf8');
const pick = (n) => new RegExp('  function ' + n + '\\(c\\) \\{.*\\}').exec(m)[0];
const { calOf, weekOf } = new Function(pick('calOf') + pick('weekOf') + ' return { calOf, weekOf };')();
test('a calendar that did not come is not a calm day', () => {
  for (const c of [null, {}, { cache: null, wa: null }, { cache: { cal: [] }, wa: {} }]) { assert.equal(calOf(c), null); assert.equal(weekOf(c), null); }
  assert.equal(calOf({ cache: { cal: [1] } }).length, 1); assert.equal(weekOf({ wa: { days: [] } }).length, 0, 'a week with no days left was still read');
  const src = m.slice(m.indexOf('  function drawNow() {'), m.indexOf('  // ---- what stands out')), say = (cdat) => { const box = {};
    new Function('$', 'BY', 'S', 'isCry', 'sessionNow', 'calOf', 'nextEvent', 'NOCAL', 'esc', 'inTxt', 'document', src + ' drawNow();')(() => box, { eur: { legs: ['EUR'] } }, { k: 'eur', cdat }, () => false, () => ({ word: 'open' }), calOf, () => null, 'NOCAL', String, String, { hidden: false }); return box.innerHTML; };
  assert.match(say({ cache: null }), /NOCAL/); assert.doesNotMatch(say({ cache: null }), /No high-impact/); assert.match(say({ cache: { cal: [1] } }), /No high-impact release for EUR in the next 24 hours/); assert.doesNotMatch(say(null), /NOCAL|No high/);
});
test('every place that says "no release" asks first', () => {
  for (const x of ['No high or medium-impact release left', "'No high-impact release left in the calendar"]) { const i = m.indexOf(x); assert.match(m.slice(i - 40, i), /(calOf|weekOf)\(c\) \? '?$/); }
  assert.match(m, /c && !weekOf\(c\) \? NOCAL : c \? 'No high-impact release for/); assert.doesNotMatch(m, /cache\.cal \?/);
  assert.doesNotMatch(d, /has not spoken yet|has not written a forecast yet|No macro data yet/);
});
