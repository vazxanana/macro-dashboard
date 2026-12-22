import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calculate} from './trend-volume.mjs';

const rows=Array.from({length:61},(_,i)=>[i*86400,100+i,101+i,99+i,i+1]);
test('Relative volume uses the same UTC slot, excluding the entry bar and current sample from its mean',()=>{
  const input=rows.flatMap(b=>[b,[b[0]+300,120,121,119,900]]);
  const x={t:60*86400+300,direction:1};
  const f=calculate(input,[x],5).get(x);
  assert.equal(f.rv10,61/55.5);
  assert.equal(f.rv,61/50.5);
  assert.equal(f.rv40,61/40.5);
  assert.deepEqual(f,calculate(input.slice(0,-1),[x],5).get(x));
});
test('Trend strength is side independent and direction reverses',()=>{
  const a={t:60*86400+300,direction:1}, b={...a,direction:-1};
  const result=calculate(rows,[a,b],5);
  assert.equal(result.get(a).adx,100);
  assert.equal(result.get(b).adx,100);
  assert.equal(result.get(a).dir,1);
  assert.equal(result.get(b).dir,-1);
  assert.equal(result.get(a).extension,-result.get(b).extension);
});
test('Incomplete intervals and stale candles are unavailable',()=>{
  const bars=rows.flatMap(b=>[b,[b[0]+300,...b.slice(1)],[b[0]+600,...b.slice(1)]]);
  const x={t:60*86400+900,direction:1};
  assert.ok(calculate(bars,[x],15).has(x));
  assert.equal(calculate(bars.slice(0,-1),[x],15).has(x),false);
});
test('Future bars and their volumes cannot change a past reading',()=>{
  const x={t:45*86400+300,direction:1};
  assert.deepEqual(calculate(rows,[x],5).get(x),calculate(rows.slice(0,46),[x],5).get(x));
});
