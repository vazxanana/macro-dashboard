import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {explainStudyMapping,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart=(market,frame,...indicators)=>bridgeSnapshot({ready:true,market,frame,indicators});

test('Study mapping explains reuse, exact additions and signed duration differences without unrelated labels',()=>{
  const source=chart('gold','1h','EMA 20','SMA 10','WMA 30','RSI 14');
  const target=chart('silver','30m','EMA 42','WMA 59','ATR 14');
  const before=JSON.stringify([source,target]);
  const reply=explainStudyMapping(source,target,5);
  assert.match(reply,/From Gold 1h to Silver 30m/);
  assert.match(reply,/EMA 20 spans 1200 minutes\. Keep EMA 42 for 1260 minutes, 5 percent longer/);
  assert.match(reply,/SMA 10 spans 600 minutes\. Add SMA 20 for 600 minutes, exact duration/);
  assert.match(reply,/WMA 30 spans 1800 minutes\. Keep WMA 59 for 1770 minutes, 1\.67 percent shorter/);
  assert.doesNotMatch(reply,/RSI|ATR|fingerprint/i);
  assert.equal(JSON.stringify([source,target]),before);
});
test('Study mapping understands weekly, daily and rounded whole periods',()=>{
  assert.match(explainStudyMapping(chart('gold','1w','HMA 2'),chart('silver','1d'),0),/HMA 2 spans 20160 minutes.*Add HMA 14 for 20160 minutes, exact duration/);
  assert.match(explainStudyMapping(chart('gold','30m','EMA 5'),chart('silver','1h'),20),/EMA 5 spans 150 minutes.*Add EMA 2 for 120 minutes, 20 percent shorter/);
});
test('Study mapping withholds impossible or malformed transfers and empty references',()=>{
  const target=chart('silver','1h');
  for(const source of [null,chart('gold','1m','EMA 2'),chart('gold','1h','RSI 14'),
    {...target,market:'invalid chart name'},{...target,families:{...target.families,ema:['private label']}}])
    assert.equal(explainStudyMapping(source,target,25),null);
});
