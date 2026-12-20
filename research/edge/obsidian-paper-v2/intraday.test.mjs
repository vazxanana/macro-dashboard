import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vote,variation} from './intraday.mjs';

test('Entry bar must be closed and future entries cannot vote',()=>{
  const entries=[[300,1],[600,-1],[900,-1]];
  assert.equal(vote(entries,599,3600),0);
  assert.equal(vote(entries,600,3600),1);
  assert.equal(vote(entries,899,3600),1);
});
test('Repeated same direction is one vote and disagreement abstains',()=>{
  assert.equal(vote([[300,-1],[300,-1]],900,3600),-1);
  assert.equal(vote([[300,1],[300,-1]],900,3600),0);
});
test('The window includes its start and ignores expired entries',()=>{
  assert.equal(vote([[300,1]],3900,3600),1);
  assert.equal(vote([[300,1]],3901,3600),0);
  assert.equal(vote([],3901,3600),0);
});
test('Quarterly differences are paired and preserve constant gains',()=>{
  const base=Array.from({length:24},(_,i)=>({t:Date.UTC(2021,i*3,1)/1000,net:i-12}));
  assert.deepEqual(variation(base,base),[0,0]);
  assert.deepEqual(variation(base,base.map(x=>({...x,net:x.net+1}))),[24,24]);
});
