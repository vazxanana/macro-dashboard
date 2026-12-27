'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../assets/ms-script');
const {scan} = require('../assets/cp-pine-syntax');
const bars = Array.from({length:12}, (_,i) => ({
  time: 1704067200+i*60, open:1, high:2, low:0, close:1, volume:10
}));
const run = body => P.run('pine', '//@version=6\nindicator("Literals")\n'+body, bars);

test('leading decimal exponents evaluate as floats and highlight as whole numbers', () => {
  const source = 'plot(.5e+2 - .25E-1 + 1.e0 + 2e2)';
  assert.equal(run(source).plots[0].v[0], 250.975);
  assert.deepEqual(scan(source).filter(t=>t.kind==='number').map(t=>t.value),
    ['.5e+2','.25E-1','1.e0','2e2']);
});

test('incomplete literals identify the physical line and the missing part', () => {
  for (const literal of ['.3E+', '2e-', '5e', '"unfinished', "'unfinished\\"]) {
    assert.throws(()=>run('x = 1\nvalue = '+literal+'\nplot(x)'), err => {
      assert.equal(err.line, 4);
      assert.match(err.message, /["']/.test(literal) ? /unterminated string/i : /exponent.*digit/i);
      return true;
    });
  }
});

test('triple-quoted text keeps comments, calls and numbers inside the string', () => {
  for (const quote of ['"""', "'''"]) {
    const literal = quote+'first\r\n// plot(.5E3)\r\nlast'+quote;
    const source = 's = '+literal+'\r\nplot(1) // outside';
    const tokens = scan(source);
    assert.equal(tokens.map(t=>t.value).join(''), source);
    assert.deepEqual(tokens.filter(t=>t.kind==='string'), [{kind:'string',value:literal}]);
    assert.deepEqual(tokens.filter(t=>t.kind==='comment').map(t=>t.value), ['// outside']);
    assert.equal(run(source).plots[0].v[0], 1);
    assert.deepEqual(scan(literal.slice(0,-3)), [{kind:'string',value:literal.slice(0,-3)}]);
  }
});

test('escaped quotes, wrapped text and comments do not trigger incomplete literal errors', () => {
  const source = 'a = "say \\"hello\\""\nb = "one\n  two"\nplot(str.length(a) + str.length(b)) // 3e- "';
  assert.equal(run(source).plots[0].v[0], 18);
});
