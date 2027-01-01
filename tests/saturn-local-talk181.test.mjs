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
test('resume pending clarification with the original lock after a different reading',()=>{
 const {say,t,ask}=fixture();
 say('lock market');say('change the topic');say('news or price');
 assert.match(say('hold that thought'),/Paused.*market locked.*news for gold.*price for gold/);
 t.hear();t.did('silver news private phrase','read',{intent:'news',market:'xag'});
 assert.match(say('what was my paused correction?'),/market locked/);
 assert.match(say('resume the correction'),/Resumed.*choose 1/);
 assert.match(say('check that reading'),/Choose a reading/);
 assert.match(say('i said news not price'),/news for gold.*market locked/);
 assert.equal(ask('check that reading').ask,'news for gold');
});
test('swap independent drafts without merging their histories',()=>{
 const {say,t}=fixture();
 say('silver');say('news');say('undo');say('pause my draft');
 t.hear();t.did('gold levels','read',{market:'xau',intent:'levels'});
 say('you keep mishearing me');say('lock topic');
 assert.match(say('compare drafts'),/Current • levels for gold.*Paused • trend for silver.*market, topic, field lock/);
 assert.match(say('pause my correction'),/Already paused/);
 assert.match(say('swap drafts'),/Resumed • trend for silver/);
 assert.match(say('redo'),/news for silver/);
 assert.match(say('swap drafts'),/levels for gold.*topic locked/);
 assert.match(say('discard the paused draft'),/Dropped/);
 assert.match(say('undo'),/levels for gold/);
});
test('question previews cannot extend the original deadline or trigger a lookup',()=>{
 const {say,advance}=fixture();
 assert.match(say('pause this correction?'),/Still editing/);
 say('change the market');
 assert.match(say('park the correction'),/waiting for the market/);
 advance(299000);
 assert.match(say('resume the paused draft?'),/1 second left/);
 advance(1000);
 assert.match(say('resume the paused draft'),/no recent paused/);
});
test('forget suspended corrections on reset and preserve existing choice cancellation',()=>{
 const {say,t}=fixture();
 say('silver or gold');
 assert.match(say('back to my draft'),/trend for gold/);
 say('pause my draft');
 t.reset();
 assert.match(say('resume the paused draft'),/no recent paused/);
});
