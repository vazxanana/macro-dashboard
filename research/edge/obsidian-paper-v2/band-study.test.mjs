import {test} from 'node:test';
import assert from 'node:assert/strict';
import {band} from './band-study.mjs';

const rows=Array.from({length:61},(_,i)=>[i*900,100,101,99]);
rows.push([61*900,99,104,98]);
test('Only the just-closed candle can supply a new rejection',()=>{
  const before={t:62*900-1,direction:1},at={...before,t:62*900};
  const map=band(rows,[at,before],15);
  assert.equal(map.get(before).failed,false);
  assert.equal(map.get(at).failed,true);
  assert.equal(map.get(at).htf,-1);
  assert.equal(map.get(at).er,1);
  assert.deepEqual(map.get(before),band(rows.slice(0,-1),[before],15).get(before));
});
test('Short entries use the lower EMA band with inverted direction',()=>{
  const mirrored=rows.map(([t,c,h,l])=>[t,200-c,200-l,200-h]);
  const x={t:62*900,direction:-1};
  const f=band(mirrored,[x],15).get(x);
  assert.equal(f.failed,true);
  assert.equal(f.htf,-1);
});
test('No use of stale prices after a missing interval',()=>{
  const x={t:63*900,direction:1};
  assert.equal(band(rows,[x],15).size,0);
});
