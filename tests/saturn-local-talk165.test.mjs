import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

const gold='Gold is 2,500.0, up 1.00% on the previous day’s close. Today’s range so far 2,450.0 – 2,510.0. OANDA mid price; days run on UTC.';
const silver='Silver is 31.000, down 2.25% on the previous day’s close. Today’s range so far 30.000 – 32.000. OANDA mid price; days run on UTC.';
function page(){
  let time=1000,answer='';
  const t=S.create({desk,now:()=>time});
  function read(market,text){
    const q=desk.called(market)+' price';
    t.hear();t.rewrite(q,answer);t.did(q,'read',{market,intent:'price'});
    answer=text;
  }
  read('xau',gold);
  return {read,expire(){time+=300000;},ask(q){
    t.hear();
    const r=t.rewrite(q,answer);
    assert.ok(r?.text&&!r.ask,q);
    return answer=r.text;
  }};
}
test('translate range percentages in either direction and correct the measurement',()=>{
  const p=page();
  assert.match(p.ask('what price is 25% of the range?'),/Hypothetical.*25% up from the low gives 2465/);
  assert.match(p.ask('from the other end?'),/25% down from the high gives 2495/);
  assert.match(p.ask('no, I meant 40 percent'),/40% down from the high gives 2486/);
  assert.match(p.ask('how did you calculate that?'),/2510 − 40% × 60 = 2486/);
  assert.match(p.ask('how far is it from the actual price?'),/14 below.*2500.*-23.33 percentage points/);
  assert.match(p.ask('go back to the previous scenario'),/25% down from the high gives 2495/);
  assert.match(p.ask('original price'),/^83.33%/);
});
test('reject invalid percentages and retain previous scenario across rounding and numeric repairs',()=>{
  const p=page();
  assert.match(p.ask('show me 33.33% up the range'),/2470 rounded/);
  assert.match(p.ask('I meant 104%'),/0 to 100/);
  assert.match(p.ask('I meant 2,480.0'),/Hypothetical.*50%/);
  assert.match(p.ask('undo that hypothetical'),/2470 rounded/);
  assert.match(p.ask('list saved quotes'),/gold .*2500 /);
});
test('correct a quote selection without repeating the question or sharing scenario history',()=>{
  const p=page();
  p.read('xag',silver);
  p.ask('compare the last two quotes');
  assert.match(p.ask('where is 75% of the range?'),/first or second/);
  assert.match(p.ask('second quote'),/31.5/);
  assert.match(p.ask('sorry, I meant the first quote'),/2495/);
  assert.match(p.ask('undo that hypothetical'),/83.33%.*gold/);
  assert.match(p.ask('how far from the low'),/50 above/);
  assert.match(p.ask('I meant the second quote'),/1 above.*silver/);
});
test('do not calculate scenarios from expired observations',()=>{
  const p=page();
  p.ask('range position');
  p.expire();
  assert.match(p.ask('what price is 30% of the range?'),/recent displayed price/);
});
