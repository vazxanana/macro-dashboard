import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function fixture(){
  let answer='Biggest movers today:\n• Gold +1.20%\n• Silver −0.90%\n• DAX +1.20%',at=1000;
  const t=S.create({desk,now:()=>at});
  return {tick:ms=>at+=ms,ask(q){
    t.hear();
    const r=t.rewrite(q,answer);
    assert.equal(r?.ask,undefined);
    answer=r?.text??t.reply(q,{lastAnswer:answer})??'';
    return answer;
  }};
}
test('filtered positions differ from original positions and explain both',()=>{
  const {ask}=fixture();
  ask('the green ones');
  assert.match(ask('second of those'),/DAX/);
  assert.match(ask('why that one'),/match 2 of 2, position 3 of 3/);
  assert.match(ask('the second one'),/Silver/);
});
test('spoken correction checks the old choice and supports retraction',()=>{
  const {ask}=fixture();
  ask('the second one');
  assert.match(ask('sorry, I meant the third one, not the second one'),/DAX/);
  assert.match(ask('the first instead of the second'),/does not match/);
  assert.match(ask('undo my last pick'),/Silver/);
  assert.match(ask('clear my selection'),/cleared/);
  assert.match(ask('next'),/Choose a line first/);
});
test('filtered navigation respects edges and keeps the matching group',()=>{
  const {ask}=fixture();
  ask('the green ones');
  assert.match(ask('first match'),/Gold/);
  assert.match(ask('next match'),/DAX/);
  assert.match(ask('next match'),/within the 2/);
  assert.match(ask('previous match'),/Gold/);
  assert.doesNotMatch(ask('show the matches again'),/Silver/);
  ask('show the full list');
  assert.match(ask('last match'),/Choose a group/);
});
test('the other one requires exactly one alternative and a selection',()=>{
  const {ask}=fixture();
  ask('the first one');
  assert.match(ask('the other one'),/one alternative/);
  ask('which market rose most');
  assert.match(ask('the other one'),/one alternative/);
  assert.match(ask('the last of them'),/DAX/);
  assert.match(ask('the other one'),/Gold/);
});
test('pair order follows the displayed comparison and rejects positional actions',()=>{
  const {ask}=fixture();
  ask('compare third and first');
  assert.match(ask('the first of those'),/DAX/);
  assert.match(ask('delete the other one'),/not done/);
  assert.match(ask('approve the second match'),/not done/);
  assert.match(ask('the other one'),/Gold/);
});
test('corrections never refresh the list expiry time',()=>{
  const {ask,tick}=fixture();
  ask('the green ones');
  tick(299999);
  ask('the first match');
  tick(1);
  assert.match(ask('the other one'),/no longer in focus/);
});
