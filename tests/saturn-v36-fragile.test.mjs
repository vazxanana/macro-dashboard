import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {fragileStops}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const now=1000000;
const entry=(market,age,ok=false,frame='1h')=>({market,at:now-age,ok,frame});

test('Fragile stops rank repeated failures by count then latest failure without retaining raw events',()=>{
  const events=[entry('xau',700),entry('xag',600),entry('wtico',500),entry('xau',400),
    entry('xau',300),entry('wtico',200),entry('xag',100),entry('eurusd',0)];
  const original=structuredClone(events);
  assert.deepEqual(fragileStops(events,now),[
    {market:'xau',frame:'1h',count:3},{market:'xag',frame:'1h',count:2},{market:'wtico',frame:'1h',count:2}
  ]);
  assert.deepEqual(events,original);
});
test('Fragile stops reset only the matching market and frame after success',()=>{
  const events=[entry('xau',60),entry('xau',50),entry('xau',40,false,'30m'),entry('xau',30,true),
    entry('xau',20),entry('xau',10,false,'30m')];
  assert.deepEqual(fragileStops(events,now),[{market:'xau',frame:'30m',count:2}]);
  assert.equal(fragileStops([...events,entry('xau',0)],now)[0].count,2);
});
test('Fragile stops ignore expired, future and malformed observations including invalid successes',()=>{
  const events=[null,entry('xau',600000),entry('xau',599999),entry('xau',1),entry('xau',0,'true'),
    entry('constructor',0),entry('constructor',0),entry('xag',0,false,'3h'),entry('xag',0,false,'3h'),
    entry('xau',NaN,true),entry('xau',-1,true)];
  assert.deepEqual(fragileStops(events,now),[{market:'xau',frame:'1h',count:2}]);
  assert.deepEqual(fragileStops(events,NaN),[]);
  assert.deepEqual(fragileStops(null,now),[]);
});
