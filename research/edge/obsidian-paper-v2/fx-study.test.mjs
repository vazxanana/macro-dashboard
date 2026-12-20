import test from 'node:test';
import assert from 'node:assert/strict';
import {signals,freeAt} from './fx-study.mjs';

test('slot is blocked on admission, freed on exit and reset annually',()=>{
  const t=Date.UTC(2026,0,1)/1000;
  const orders=[0,1,2,3,4].map(i=>({ts:t+i}));
  assert.deepEqual(freeAt(orders,[{t:t-10,end:null},{t:t+1,end:t+3},{t:t+4,end:null}]),[orders[0],orders[3]]);
});
test('daily rules use completed bars and mirror low and high sweeps',()=>{
  const b=[1,2,3,4].map(close=>({close,low:close-1,high:close+1}));
  b[3]={close:3.9,low:1,high:4};
  assert.deepEqual(signals(b,3),{ibs:-1,streak:-1,sweep:1,break:0});
  const reversed=b.map(({close,high,low})=>({close:10-close,high:10-low,low:10-high}));
  reversed.push({close:0,high:100,low:0});
  assert.deepEqual(signals(reversed,3),{ibs:1,streak:1,sweep:-1,break:0});
});
