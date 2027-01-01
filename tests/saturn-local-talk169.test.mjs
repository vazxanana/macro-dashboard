import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function fixture(){
 let at=1000;
 const t=talk.create({desk,now:()=>at,store:{setItem(){assert.fail('draft must not persist');}}});
 t.hear();t.did('gold trend private phrase','read',{market:'xau',intent:'trend'});
 const ask=q=>{t.hear();return t.rewrite(q);};
 const say=q=>{
  const result=ask(q);
  assert.ok(result?.text&&!result.ask,q);
  assert.doesNotMatch(result.text,/private phrase/);
  return result.text;
 };
 say('you keep mishearing me');
 return {ask,say,t,advance:ms=>at+=ms};
}
test('a locked field prevents partial changes and the final reading contains only canonical fields',()=>{
 const {say,ask}=fixture();
 say('lock the topic');
 assert.match(say('I meant silver price'),/Unlock the topic.*trend for gold/);
 assert.match(say('silver'),/trend for silver/);
 say('unlock topic');
 say('change topic to levels');
 assert.match(say('what changed?'),/Original • trend for gold.*market and topic.*levels for silver/);
 assert.equal(ask('check that reading').ask,'levels for silver');
});
test('trial edits, ambiguous choices and approval words do not launch requests',()=>{
 const {say,ask}=fixture();
 assert.match(say('what if I meant silver?'),/trend for silver.*Draft • trend for gold/);
 say('change the market');
 assert.match(say('news'),/just the market/);
 say('silver or gold');say('yes');say('check that reading');
 say('silver');say('check that reading？');
 assert.equal(ask('check that reading').ask,'trend on silver');
});
test('restore one field or a previous draft, respecting undo branching',()=>{
 const {say}=fixture();
 say('silver');say('news');
 assert.match(say('restore original market'),/news for gold/);
 assert.match(say('show correction history'),/1\. trend for gold.*2\. trend for silver.*3\. news for silver/);
 assert.match(say('undo correction'),/news for silver/);
 assert.match(say('redo correction'),/news for gold/);
 say('undo correction');
 assert.match(say('restore draft 2'),/trend for silver/);
 assert.match(say('redo correction'),/isn’t available/);
});
test('the draft cannot outlive the original reading, cancellation or reset',()=>{
 const p=fixture();
 p.advance(299999);p.say('silver');p.advance(1);
 assert.match(p.say('check that reading'),/expired/);
 for(const reset of [false,true]){
  const f=fixture();f.say('silver');
  if(reset)f.t.reset();else f.say('cancel the correction');
  assert.notEqual(f.ask('check that reading')?.ask,'trend on silver');
 }
});
