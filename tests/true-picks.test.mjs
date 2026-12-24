import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../api/evolve.js';
import paper from '../api/_true-picks.js';
test('True picks require owner and GET',async()=>{
  for(const [u,method,code] of [[null,'GET',401],['member','GET',404],['owner','POST',405]]){
    const res={setHeader(){},status(n){this.code=n;return this},json(){}};
    await api.handle({method,query:{portfolio:'true-picks'}},res,{who:async()=>u&&{u},sameOrigin:()=>true});
    assert.equal(res.code,code);
  }
});
test('True respects December lock and new month reset, reusing finished sessions',async()=>{
  const now=Date.UTC(2026,11,24)/1000;
  assert.equal((await paper.track({now})).paused,true);
  const cache=[];
  const db={prepare:()=>({all:async()=>({results:cache}),run:async()=>{},bind:(day,doc)=>({run:async()=>cache.push({day,doc})})})};
  const session=async day=>({rows:[{net:10,t:day}]});
  for(let i=0;i<2;i++){
    const a=await paper.track({now:Date.UTC(2027,1,3)/1000,db,session});
    assert.equal(a.records.length,2);
    assert.equal(a.paused,true);
    assert.equal(cache.length,2);
  }
});
test('Opening and BTC rules use only available NY candles',()=>{
  const day=Date.UTC(2027,0,6)/1000;
  const stamp=m=>paper.clock(day,m);
  const nas=Array.from({length:97},(_,i)=>({time:stamp(480+i*5),open:i===33?105:100,high:101,low:99,close:100}));
  const btc=nas.map(()=>({close:101,volume:1,quote:100}));
  const read=m=>paper.signals(day,stamp(m),[],nas.filter(x=>x.time<=stamp(m)),btc,[]);
  assert.equal(read(650).length,0);
  assert.deepEqual(read(655).map(r=>r.status),['open','open']);
  assert.deepEqual(read(960).map(r=>r.status),['time','time']);
});
