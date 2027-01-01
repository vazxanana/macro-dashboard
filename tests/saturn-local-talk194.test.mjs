import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

const rows='8. Indigo +1.00%\n3. Amber -2.00%\n6. Jade +0.50%\n2. Quartz +2.00%';
function chat(answer=rows){
  let now=100;
  const t=talk.create({desk,now:()=>now});
  const ask=(q,replayAllowed=true)=>{
    t.hear();
    const result=t.rewrite(q,answer,{replayAllowed});
    assert.ok(!result?.ask,q);
    answer=result?.text||'';
    return answer;
  };
  return {ask,advance:n=>now+=n,t};
}
test('original positions, displayed labels and current pair slots stay separate',()=>{
  const {ask}=chat();
  assert.match(ask('compare the fourth and the first'),/Quartz.*Indigo/s);
  assert.match(ask('No, I meant replace the first one with the third'),/Jade.*Indigo/s);
  assert.match(ask('which lines are we comparing?'),/position 3 \(#6\).*position 1 \(#8\)/);
  assert.match(ask('replace line #8 with #3'),/Jade.*Amber/s);
  assert.match(ask('replace line #8 with #2'),/not in this pair/);
  assert.match(ask('keep the second one and use the fourth'),/Quartz.*Amber/s);
  assert.match(ask('show me the left one in the pair'),/Quartz/);
  assert.match(ask('the other one'),/Amber/);
});
test('a hypothetical edit leaves the actual pair and its undo history intact',()=>{
  const {ask}=chat();
  ask('compare first and second');
  assert.match(ask('what if we replaced the second with the fourth?'),/Indigo.*Quartz.*kept your current pair/s);
  assert.match(ask('repeat the current pair'),/Indigo.*Amber/s);
  assert.match(ask('undo pair edit'),/no pair edit/);
  assert.match(ask('swap the two lines'),/Amber.*Indigo/s);
  assert.match(ask('what changed in the pair?'),/Before.*position 1.*position 2.*Now.*position 2.*position 1/);
  assert.match(ask('undo the last pair edit'),/Indigo.*Amber/s);
  assert.match(ask('redo pair change'),/Amber.*Indigo/s);
  ask('undo pair edit');
  ask('change the right one to the third');
  assert.match(ask('redo pair change'),/no pair edit/);
  assert.match(ask('repeat the current pair'),/Indigo.*Jade/s);
});
test('filtered references stay anchored to the whole matched group during corrections',()=>{
  const {ask}=chat();
  assert.match(ask('the green ones'),/Indigo.*Jade.*Quartz/s);
  assert.match(ask('compare the first and second of those'),/Indigo.*Jade/s);
  assert.match(ask('replace the second with the third match'),/Indigo.*Quartz/s);
  assert.match(ask('replace the first with the fourth match'),/unique displayed number|matching lines/);
  assert.match(ask('show the current pair'),/Indigo.*Quartz/s);
  ask('show the original list');
  assert.match(ask('redo pair edit'),/Compare two lines first/);
});
test('recalculate only supported displayed differences, preserve the pair on invalid replacements',()=>{
  const {ask}=chat('Biggest movers today:\n• Gold +1.00%\n• Silver +0.80%\n• Gold -0.50%');
  assert.match(ask('compare first and second'),/0\.20 percentage points/);
  assert.match(ask('replace the first with the third'),/1\.30 percentage points/);
  assert.match(ask('replace the second with the third'),/unique displayed number/);
  assert.match(ask('repeat the current pair'),/1\.30 percentage points/);
  const duplicate=chat('3. Indigo\n3. Amber\n1. Jade');
  duplicate.ask('compare first and second');
  assert.match(duplicate.ask('replace line #3 with #1'),/kept both lines/);
  assert.match(duplicate.ask('repeat the current pair'),/Indigo.*Amber/s);
});
test('do not recover comparisons from an expired list or replay-disabled answer',()=>{
  const c=chat();
  c.ask('compare first and second');
  c.advance(300000);
  assert.match(c.ask('swap the pair'),/no longer in focus/);
  const p=chat();
  p.ask('compare first and second');
  assert.doesNotMatch(p.ask('show the current pair',false),/Indigo|Amber/);
  assert.doesNotMatch(p.ask('repeat the current pair'),/Indigo|Amber/);
  assert.equal(p.t.reply('show the current pair',{lastAnswer:rows,replayAllowed:false}),null);
});
