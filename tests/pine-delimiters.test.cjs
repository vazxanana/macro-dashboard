'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {scan} = require('../assets/cp-pine-syntax');
const P = require('../assets/ms-script');
const bars = Array.from({length:12}, (_,i) => ({
  time: 1704067200+i*60, open:1, high:2, low:0, close:i, volume:10
}));
const run = body => P.run('pine', '//@version=6\nindicator("Pairs")\n'+body, bars);

test('wrong closer reports the actual token and opening line, even after a wrap', () => {
  for (const [body,line,message] of [
    ['plot(\n  close[\n  1))',5,/Expected "\]" .*"\[".*line 4.*found "\)"/],
    ['x =\n  (close +\n   1]',5,/Expected "\)" .*"\(".*line 4.*found "\]"/],
    ['plot(close))',3,/Unexpected "\)"/],
    [']',3,/Unexpected "\]"/],
    ['plot(\n  close[\n  1\n// more',4,/Unclosed "\[".*"\]"/],
    ['plot(\n  close[1]\n// more',3,/Unclosed "\(".*"\)"/]
  ]) {
    assert.throws(()=>run(body),err=>{
      assert.equal(err.line,line);
      assert.match(err.message,message);
      return true;
    });
  }
});

test('nested wrapped calls ignore delimiters inside strings and comments', () => {
  const body = 'x =\n  math.max(\n    close[1], // ]\n    2)\nplot(x, title="])")';
  assert.equal(run(body).plots[0].v[10],9);
});

test('editor marks broken pairs without changing the draft or flagging text', () => {
  for (const [source,expected] of [
    ['plot(close[1))', ['[',')']],
    ['plot(close[1]', ['(']],
    ['x = close]', [']']],
    ['plot(close[1], title="]") // )', []],
    ['/* ( */ plot(1) // [', []],
    ['s = "text\r\n  ] here"\r\nplot(1)', []],
    ['s = """\n(\n"""\nplot(1)', []]
  ]) {
    const tokens = scan(source);
    assert.equal(tokens.map(t=>t.value).join(''),source);
    assert.deepEqual(tokens.filter(t=>t.kind==='invalid').map(t=>t.value),expected,source);
  }
});

test('live editor checks retain syntax diagnostics before Run', () => {
  const H = require('../assets/astraea-htf');
  const help = require('../assets/pine-help');
  for (const [body,line,message] of [
    ['plot(close[1',3,/Unclosed/],
    ['plot(close[\n  1))',4,/Expected.*line 3/],
    ['plot(.2e+)',3,/Invalid exponent/],
    ['s = "unfinished',3,/Unterminated string/]
  ]) {
    const source = '//@version=6\nindicator("Live")\n'+body;
    const fault = help.fault(source,H.writingFault(source,P,{market:'xau'}));
    assert.equal(fault.line,line);
    assert.match(fault.message,message);
    assert.equal(fault.to,null);
  }
});
