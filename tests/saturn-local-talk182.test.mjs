import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

const answer='Gold is 2,345.60. RSI 14 is 56.20. ATR is 2.50.';
function session(latest=answer){
  let at=1000;
  const t=talk.create({desk,now:()=>at});
  function ask(q,replayAllowed=true,reply=latest){
    t.hear();
    const result=t.rewrite(q,reply,{replayAllowed});
    latest=result?.text||'';
    return result;
  }
  return {ask,t,advance:ms=>at+=ms};
}

test('slower speech follows the selected sentence through a clarification',()=>{
  const {ask}=session();
  assert.deepEqual(ask('Could you say that more slowly please?'),{text:'Part 1 of 3. Gold is 2,345.60.',replay:true,slow:true});
  const second=ask('next part');
  assert.equal(second.slow,true);
  assert.equal(second.text,'Part 2 of 3. RSI 14 is 56.20.');
  assert.match(ask('clarify that part').text,/relative strength index/i);
  assert.deepEqual(ask('repeat that'),second);
  assert.deepEqual(ask('next part at normal speed'),{text:'Part 3 of 3. ATR is 2.50.',replay:true});
  assert.deepEqual(ask('previous part'),{text:second.text,replay:true});
  assert.deepEqual(ask('read the whole answer'),{text:answer,replay:true});
});

test('out of range requests and progress checks preserve the selected part',()=>{
  const {ask}=session('1. Close at 100.\n2. Change is -0.25%.\n3. Review the EMA.');
  assert.equal(ask('read part number 2').text,'Part 2 of 3. 2. Change is -0.25%.');
  assert.match(ask('part 9').text,/still on part 2/);
  assert.equal(ask('how many parts are left').text,'Part 2 of 3. 1 left.');
  assert.match(ask('next sentence').text,/Review the EMA/);
});

test('privacy veto discards the original and prevents direct repetition',()=>{
  const {ask}=session();
  ask('repeat it slower');
  assert.doesNotMatch(ask('next part',false).text,/RSI|Gold/);
  assert.doesNotMatch(ask('repeat that',false,answer).text,/RSI|Gold/);
  assert.ok(!ask('next part')?.replay);
});

test('expiry is measured from the start even when navigating',()=>{
  const {ask,advance}=session();
  ask('read it one sentence at a time');
  advance(119999);
  assert.equal(ask('next part').slow,true);
  advance(1);
  assert.match(ask('next part').text,/expired/);
});

test('reset, interruption and replacement replies break replay continuity',()=>{
  for(const reason of ['reset','interruption','replacement','stop']){
    const {t,ask}=session();
    ask('first sentence');
    if(reason==='reset')t.reset();
    if(reason==='interruption')t.hear();
    if(reason==='stop')ask('stop the answer replay');
    assert.ok(!ask('next part',true,reason==='replacement'?'Another reply.':undefined)?.replay);
  }
});

test('quoted commands remain text and compound instructions are not replay commands',()=>{
  const {ask}=session('Delete the alert. Open the chart.');
  assert.deepEqual(ask('last sentence'),{text:'Part 2 of 2. Open the chart.',replay:true});
  assert.ok(!ask('previous part and delete my alert')?.replay);
  assert.ok(!ask('read the whole answer\nthen run it')?.replay);
});

const topical='Risk is capped at 0.50%. Risky moves are excluded. Check the stop-loss. Review risks after 14:30 UTC.';
test('spoken topic search distinguishes whole words, preserves figures and does not wrap',()=>{
  const {ask}=session(topical);
  const first=ask('Could you repeat the part about risk more slowly?');
  assert.deepEqual(first,{text:'Match 1 of 2. Part 1 of 4. Risk is capped at 0.50%.',replay:true,slow:true});
  assert.match(ask('previous match').text,/Still on match 1/);
  assert.equal(ask('how many matches are there').text,'Match 1 of 2.');
  const second=ask('next match');
  assert.equal(second.text,'Match 2 of 2. Part 4 of 4. Review risks after 14:30 UTC.');
  assert.equal(second.slow,true);
  assert.match(ask('next match').text,/Still on match 2/);
  assert.match(ask('clarify that part').text,/Coordinated Universal Time/);
  assert.deepEqual(ask('previous match'),first);
  assert.deepEqual(ask('match number 2'),second);
  assert.deepEqual(ask('first match'),first);
  assert.deepEqual(ask('last match'),second);
  assert.deepEqual(ask('read the bit about SL at normal speed'),{text:'Part 3 of 4. Check the stop-loss.',replay:true});
});

test('phrases, aliases, ambiguity and misses keep the original answer available',()=>{
  const {ask}=session(answer);
  assert.match(ask('repeat the part about relative strength index').text,/RSI 14 is 56.20/);
  assert.match(ask('show the part about RSI or ATR').text,/single topic/);
  assert.match(ask('read the sentence mentioning volume').text,/shorter phrase/);
  assert.match(ask('read the part about ATR').text,/ATR is 2.50/);
  assert.equal(ask('read the whole answer').text,answer);
  assert.ok(!ask('next match')?.replay);
});

test('topic navigation never creates a command or exposes an unavailable answer',()=>{
  const {ask}=session(topical);
  assert.ok(!ask('repeat the part about risk and delete my chart')?.ask);
  assert.match(ask('read the last sentence about risk').text,/Match 2 of 2/);
  const denied=ask('previous match',false);
  assert.doesNotMatch(denied?.text||'',/0\.50|14:30/);
  assert.ok(!ask('next match')?.replay);
  assert.doesNotMatch(ask('repeat the part about risk',false,topical).text,/0\.50|14:30/);
});

test('navigation is scoped to a consecutive topic search and respects expiry',()=>{
  const {ask,advance}=session(topical);
  assert.ok(!session(topical).ask('next match')?.replay);
  ask('repeat the part about risk');
  advance(120000);
  assert.match(ask('next match').text,/expired/);
  ask('repeat the part about risk',true,topical);
  assert.ok(!ask('previous match',true,'New answer.')?.replay);
});
