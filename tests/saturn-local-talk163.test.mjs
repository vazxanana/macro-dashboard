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
function sample(){
 const p=fixture();
 for(const [i,n] of [7,8,0,6,6,1,9].entries()){
  p.read('xau',gold.replace('2,500.0','2,50'+n+'.0'));
  if(i===1)p.read('xag',silver);
  p.advance(1000+i*1000);
 }
 return p;
}
test('group only same-market displays, identify ties by count and disclose gaps between requests',()=>{
 const p=sample();
 p.ask('were my saved quotes above 2505?');
 assert.match(p.ask('were those matches consecutive?'),/5 matching displays in 3 runs.*displays 1 to 2.*2507 → 2508.*displays 4 to 5.*2506 → 2506.*display 7.*2509/s);
 assert.match(p.ask('longest quote run'),/Run 1 .*2 runs tied.*Request gaps in seconds • 1.*Movement between requests is unknown/s);
 assert.match(p.ask('what happened before that run?'),/No display before/);
 assert.match(p.ask('what came after that run?'),/Display 3 .*2500 .*did not match/s);
 assert.match(p.ask('next streak'),/Run 2 .*Repeated values may come from the same cached quote/s);
 assert.match(p.ask('shortest run'),/Run 3 .*Only one display/s);
 assert.match(p.ask('next run'),/selection is unchanged/);
 assert.match(p.ask('current run'),/Run 3 /);
});
test('go from single quote to its run and back without losing the original numbering',()=>{
 const p=sample();
 p.ask('were my saved quotes above 2505?');
 p.ask('first matching quote');
 assert.match(p.ask('which run was that quote in?'),/Run 1 /);
 assert.match(p.ask('show the highest quote in that run'),/Display 2 .*2508/s);
 assert.match(p.ask('why did that quote match?'),/Display 2 .*above 2505/s);
 p.ask('next run');
 assert.match(p.ask('select the lowest display from this streak'),/Display 4 .*Selected the earliest/s);
 assert.match(p.ask('how far apart were the requests in that run?'),/Request gaps in seconds • 4/);
});
test('hypotheticals keep the selection, actual edits clear it and undo restores it',()=>{
 const p=sample();
 p.ask('were my saved quotes above 2505?');
 p.ask('last run');
 p.ask('what if above 2508?');
 assert.match(p.ask('current run'),/Run 3 /);
 p.ask('I meant above 2508');
 assert.match(p.ask('current run'),/Select a displayed run first/);
 p.ask('undo quote edit');
 assert.match(p.ask('current run'),/Run 3 /);
 p.advance(300000);
 assert.match(p.ask('next streak'),/expired/);
});
test('reject skipped observations, empty matches and action-like follow-ups',()=>{
 const p=sample();
 p.ask('list saved prices');
 p.ask('compare quotes one and eight');
 p.ask('were those two displayed quotes above 2501?');
 assert.match(p.ask('were they in a row?'),/skips 5 other displays/);
 p.ask('were my displayed quotes above 2510?');
 assert.match(p.ask('first quote run'),/None of these displays matched/);
 p.t.hear();
 assert.doesNotMatch(p.t.rewrite('show the longest run then place an order','')?.text||'',/None of these displays matched/);
});
