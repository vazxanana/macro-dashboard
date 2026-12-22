import {test} from 'node:test';
import assert from 'node:assert/strict';
import {session,weighted,reading} from './vwap.mjs';
const bars=Array.from({length:20},(_,i)=>[i*300,10+i,11+i,9+i,1]);
test('Typical price, volume and weighted population deviation',()=>{
  const input=[[0,9,13,8,1],[300,14,14,14,3]];
  const v=weighted(input,0,1);
  assert.equal(v.avg,13);
  assert.ok(Math.abs(v.sd-Math.sqrt(3))<1e-10);
  assert.equal(weighted(input,0,1,true).avg,12);
});
test('Zero volume and missing volume never become unit weights',()=>{
  assert.equal(weighted([[0,1,1,1,0]],0,0),null);
  assert.throws(()=>weighted([[0,1,1,1]],0,0));
});
test('Rolling windows drop the oldest observation, reverse with side and ignore future bars',()=>{
  const r=reading(bars,12,3900,12,1);
  assert.equal(r.z,r.prior);
  assert.deepEqual(r,reading(bars.slice(0,13),12,3900,12,1));
  assert.equal(reading(bars,12,3900,12,-1).z,-r.z);
  assert.equal(reading(bars,12,4200,12,1),null);
});
test('Session resets and daylight saving are respected',()=>{
  const utc=(month,hour,min=0)=>Date.UTC(2025,month,15,hour,min)/1000;
  assert.equal(session(utc(0,16),'NY'),utc(0,14,30));
  assert.equal(session(utc(6,16),'NY'),utc(6,13,30));
  assert.equal(session(utc(6,12),'London'),utc(6,7));
  assert.equal(session(utc(0,23),'roll'),utc(0,22));
  assert.equal(reading(bars,4,1500,'UTC',1),null);
  assert.ok(reading(bars,5,1800,'UTC',1));
});
