import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {channelEvents}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const channel={to:100,end:10,width:2,slope:1};
const bars=(...prices)=>[10,...prices].map((close,i)=>({time:100+i,open:close,high:close,low:close,close}));
test('Sloped boundaries count distinct completed breaks and first returns at either boundary',()=>{
  const data=bars(14,15,15,11,11,14,20);
  data[3].high=20;
  assert.deepEqual(channelEvents(data,channel),{to:106,center:16,state:'inside',
    breaks:[{time:101,price:14,side:'up'},{time:104,price:11,side:'down'}],
    returns:[{time:103,price:15,side:'down'},{time:106,price:14,side:'up'}]});
});
test('A direct opposite breakout creates a new break without a return, using candle indices across time gaps',()=>{
  const data=bars(6,11,10,7);
  data[3].time=115;
  data[4].time=116;
  assert.deepEqual(channelEvents(data,{...channel,slope:-1}),{to:115,center:7,state:'above',
    breaks:[{time:101,price:6,side:'down'},{time:102,price:11,side:'up'}],returns:[]});
});
test('Exactly one to 300 completed follow-up candles are supported',()=>{
  assert.equal(channelEvents(bars(7,10),channel).state,'below');
  assert.equal(channelEvents(bars(10),channel),null);
  assert.equal(channelEvents(bars(...Array(301).fill(10)),channel).center,310);
  assert.equal(channelEvents(bars(...Array(302).fill(10)),channel),null);
});
test('Malformed anchors, invalid projected boundaries and damaged candles fail safely',()=>{
  for(const patch of [{to:99},{end:2},{width:0},{width:-1},{slope:-4},{slope:NaN},{slope:Number.MAX_VALUE}]){
    assert.equal(channelEvents(bars(11,12,13),{...channel,...patch}),null);
  }
  for(const patch of [{time:100},{time:100.5},{close:NaN},{low:0},{high:9}]){
    const data=bars(11,12);
    Object.assign(data[1],patch);
    assert.equal(channelEvents(data,channel),null);
  }
});
