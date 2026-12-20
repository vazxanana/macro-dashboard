import {test} from 'node:test';
import assert from 'node:assert/strict';
import {levels} from './range-study.mjs';

for(const month of [0,6])test('New York completed opening range in month '+(month+1),()=>{
  const t=Date.UTC(2026,month,15,month===0?14:13,30)/1000;
  const bars=[0,1,2,3,4].map(i=>[t+300*i,100,101,99]);
  bars[3]=[t+900,100,100,98];
  bars[4]=[t+1200,105,110,91];
  assert.equal(levels(bars,t+900,1,'NY',15),null);
  const v=levels(bars,t+1200,1,'NY',15);
  assert.equal(v.opposite,true);
  assert.equal(v.swept,false);
  assert.equal(v.z,0);
  assert.deepEqual(v,levels(bars.slice(0,4),t+1200,1,'NY',15));
  assert.equal(levels(bars,t+1200,-1,'NY',15).swept,true);
  assert.equal(levels(bars.slice(1),t+1200,1,'NY',15),null);
});
test('Previous session excludes current extremes and gaps at decision time',()=>{
  const t=Date.UTC(2026,0,15)/1000;
  const bars=Array.from({length:288},(_,i)=>[t+i*300,100,101,99]);
  bars.push([t+86400,102,105,99]);
  assert.equal(levels(bars,t+86700,1,'UTC',0).z,1);
  assert.equal(levels(bars,t+87000,1,'UTC',0),null);
});
