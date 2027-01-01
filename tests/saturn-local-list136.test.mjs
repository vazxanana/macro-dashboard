import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

const movers='Biggest movers today:\n• Gold +1.20%\n• Silver −0.90%\n• DAX +0.50%';
function fixture(answer=movers){
  let at=1000;
  const t=S.create({desk,now:()=>at});
  return {tick(ms){at+=ms;},ask(q){
    t.hear();
    answer=t.rewrite(q,answer)?.text??t.reply(q,{lastAnswer:answer})??'';
    return answer;
  }};
}
test('filtering keeps original positions and restores the full list',()=>{
  const {ask}=fixture();
  assert.doesNotMatch(ask('the green ones'),/Silver/);
  assert.match(ask('the second one'),/Silver/);
  assert.match(ask('why that one'),/position 2 of 3/);
  assert.match(ask('show the original list'),/Gold.*Silver.*DAX/s);
});
test('displayed numbers differ from positions',()=>{
  const {ask}=fixture('1. Gold\n7. Silver');
  assert.match(ask('number 2'),/unique displayed/);
  assert.match(ask('number 7'),/Silver/);
  assert.match(ask('the second one'),/Silver/);
  assert.match(ask('delete the second one'),/not done that/);
});
test('navigation stays within the list and compares relative selections',()=>{
  const {ask}=fixture();
  assert.match(ask('the first one'),/Gold/);
  assert.match(ask('previous'),/no previous/);
  assert.match(ask('next'),/Silver/);
  assert.match(ask('compare previous and next'),/Gold.*DAX.*0\.70 percentage points/s);
});
test('only known single-move rows qualify for percentage point math',()=>{
  assert.match(fixture().ask('compare first and second'),/2\.10 percentage points/);
  assert.doesNotMatch(fixture(movers.replace('Gold','Other')).ask('compare first and second'),/percentage points/);
  assert.doesNotMatch(fixture(movers.replace('Gold','Gold −0.05%')).ask('the green ones'),/Gold/);
});
test('magnitude preserves ties while a decline selects only falling markets',()=>{
  const {ask}=fixture(movers.replace('0.90','1.20'));
  assert.match(ask('which one moved most'),/Gold.*Silver.*Tied/s);
  assert.match(ask('which one fell most'),/Silver/);
  assert.match(ask('which one rose most'),/Gold/);
});
test('another selection does not extend the five minute window',()=>{
  const {ask,tick}=fixture();
  ask('the second one');
  tick(299999);
  assert.match(ask('next'),/DAX/);
  tick(1);
  assert.match(ask('previous'),/no longer in focus/);
});
