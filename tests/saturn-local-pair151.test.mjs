import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');

function fixture(start=1000){
  let at=start,answer='';
  const t=S.create({desk,now:()=>at});
  function read(market,text){
    const q=desk.called(market)+' price';
    t.hear();t.rewrite(q,answer);t.did(q,'read',{market,intent:'price'});
    answer=text;
  }
  function ask(q){
    t.hear();
    const r=t.rewrite(q,answer);
    assert.ok(r?.text&&!r?.ask);
    return answer=r.text;
  }
  return {ask,read,t,advance:ms=>{at+=ms;}};
}
const gold='Gold is 2,500.0, up 1.00% on the previous day’s close. Today’s range so far 2,450.0 – 2,510.0. OANDA mid price; days run on UTC.';
const silver='Silver is 31.000, down 2.25% on the previous day’s close. Today’s range so far 30.000 – 32.000. OANDA mid price; days run on UTC.';
function history(){
  const p=fixture();
  p.read('xau',gold);p.advance(1000);
  p.read('xag',silver);p.advance(1000);
  p.read('xau',gold.replace('2,500.0','2,507.0'));p.advance(1000);
  p.read('xau',gold.replace('2,500.0','2,503.0'));p.advance(1000);
  p.read('xau',gold.replace('2,500.0','2,509.0'));
  return p;
}
test('numbered comparison sorts by request order, remembers both selected endpoints and isolates that market',()=>{
  const p=history();
  assert.match(p.ask('list saved prices'),/Quote 1.*gold.*Quote 2.*silver.*Quote 5.*2509/s);
  assert.match(p.ask('compare quotes four and one'),/rose by 3.*Quote 1.*Quote 4.*3 seconds apart/s);
  assert.match(p.ask('what happened between them?'),/2500 → 2507 → 2503.*1 increase, 1 decrease.*unknown/s);
  assert.match(p.ask('how far apart were they?'),/3 seconds apart/);
});
test('a filtered list keeps original numbers and the cursor stays put after a failed step',()=>{
  const p=history();
  const menu=p.ask('show recent prices for this market');
  assert.match(menu,/Quote 1.*Quote 3.*Quote 5/s);
  assert.doesNotMatch(menu,/Quote 2/);
  assert.match(p.ask('first saved quote'),/Quote 1.*50 above.*10 below/s);
  assert.match(p.ask('previous saved quote'),/kept your selection/);
  assert.match(p.ask('next saved quote'),/Quote 3/);
  assert.match(p.ask('compare this quote with the previous one'),/rose by 7/);
  assert.match(p.ask('show intervening prices'),/no intervening/);
  assert.match(p.ask('compare quotes 2 and 4'),/unavailable/);
});
test('expired menu numbers cannot silently select newer quotes',()=>{
  const p=history();
  p.ask('list saved prices');
  p.advance(296000);
  assert.match(p.ask('show quote one'),/unavailable/);
  assert.match(p.ask('list saved prices'),/Quote 2.*silver/s);
  assert.match(p.ask('compare quotes two and two'),/two different/);
  assert.match(p.ask('compare prices two and four'),/absolute daily move/);
  assert.match(p.ask('what happened between them?'),/same market/);
});
test('new readings retire a menu and repeated text does not supply a missing endpoint',()=>{
  const p=history();
  p.ask('list saved prices');
  p.read('xau',gold);
  assert.match(p.ask('compare prices 1 and 2'),/list saved prices.*first/);
  p.read('xau','unavailable');
  assert.match(p.ask('list saved prices'),/recent completed/);
});
