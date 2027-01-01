import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {combine}=createRequire(import.meta.url)('../assets/saturn-mtf.js');
const frame=(f,way,more={})=>({f,r:{way,zones:{},brokeAt:120,...more},closed:[{time:100,low:99,high:102}]});
const higher=()=>frame('4h',1,{zones:{demand:{away:0,low:98,high:100}}});

test('no candles is unavailable rather than directionless',()=>{
  const c=combine([higher(),frame('1h',0),{f:'15m',r:{short:0,way:0},closed:[]}]);
  assert.deepEqual(c.none,['1h']);
  assert.deepEqual(c.missing,['15m']);
  assert.equal(c.unavailableLower,'15m');
  assert.deepEqual(c.setups,[]);
});
test('matching outer frames retain the intervening disagreement',()=>{
  const c=combine([higher(),frame('1h',-1),frame('15m',1)]);
  assert.deepEqual(c.setups[0].interrupted,['1h']);
  assert.equal(c.clash.length,2);
});
test('delayed or challenged lower readings cannot confirm a new visit',()=>{
  for(const reason of ['delayed','crossed']){
    const c=combine([higher(),frame('15m',1,{[reason]:true})]);
    assert.equal(c.setups[0].fresh,false);
    assert.equal(c.setups[0][reason],true);
  }
});
test('an undefined normalized zone distance is not evidence of proximity',()=>{
  const h=higher();
  h.r.zones.demand.away=NaN;
  assert.deepEqual(combine([h,frame('15m',1)]).setups,[]);
});
