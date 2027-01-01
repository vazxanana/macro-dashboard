import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

test('spoken and typed control lists preserve the layout and panel arguments',()=>{
  const expected=[{a:'layout',n:2},{a:'panel',n:2},{a:'sw',k:'vol',on:false}];
  for(const q of [
    'Step one: show 2 charts. Step two: select chart 2. Step three: hide volume.',
    '1. show 2 charts\n2. select chart 2\n3. hide volume',
    'First, show 2 charts. Next, select chart 2. Finally, hide volume.',
    '• show 2 charts\n• select chart 2\n• hide volume',
    'Show 2 charts, after that select chart 2, and then hide volume'
  ])assert.deepEqual(C.parse(q),expected,q);
});
test('a date, a compound control name and a time zone keep their own arguments',()=>{
  assert.deepEqual(C.parse('Set the time zone to New York, then go to March 3, 2025 and show bid and ask lines',Date.UTC(2026,11,29)),[
    {a:'tz',name:'new york'},{a:'date',d:'2025-03-03'},{a:'sw',k:'ba',on:true}
  ]);
  assert.equal(C.parse('first candle')[0].a,'edge');
});
test('a broken list gives a local clarification without running its prefix',async()=>{
  const env={page:{hands:{state(){assert.fail('unexpected chart access');}}}};
  for(const q of ['Step one zoom in step three hide volume','1) hide volume 2) zoom in 2) zoom out',
    'first zoom in then','step one hide volume step two','1) zoom in 2) do not hide volume','zoom in;; zoom out']){
    assert.equal(C.parse(q),null,q);
    const out=await C.turn(q,env).run();
    assert.equal(out.ok,false);
    assert.match(out.text,/No chart steps ran/);
  }
});
test('soft replay commands need explicit replay context in the sequence',()=>{
  assert.deepEqual(C.parse('start replay then pause then next candle').map(x=>x.a),['rpstart','rp','rp']);
  assert.equal(C.parse('zoom in then play'),null);
  assert.equal(C.parse('exit replay then play'),null);
  assert.equal(C.parse('Step one: add EMA 20. Step two: mark supply.'),null);
});
