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
test('compare options against the current draft and preview a selection before a separate check',()=>{
 const {say,ask}=fixture();
 assert.match(say('silver trend or silver news'),/Different topic/);
 assert.match(say('what would each change?'),/market from gold to silver.*topic from trend to news/);
 assert.match(say('which one is closer to my draft?'),/first changes fewer/);
 assert.match(say('which one keeps my topic?'),/would give trend for silver/);
 assert.match(say('check that reading'),/Choose a reading/);
 assert.match(say('not the first one'),/Updated.*news for silver/);
 assert.equal(ask('check that reading').ask,'news for silver');
});
test('combine two fields without committing a question or losing undo',()=>{
 const {say}=fixture();
 say('silver trend or gold news');
 assert.match(say('preview market from first and topic from second'),/would give news for silver/);
 assert.match(say('take market from first and topic from second'),/Updated.*news for silver/);
 assert.match(say('undo'),/trend for gold/);
 say('gold or silver');
 say('neither');
 assert.match(say('redo'),/news for silver/);
});
test('preserve locks and field prompts when resolving alternative corrections',()=>{
 const {say}=fixture();
 say('lock market');
 assert.match(say('silver or gold'),/Unlock the market/);
 say('change the topic');
 assert.match(say('gold or silver'),/two alternatives for the topic/);
 say('news or price');
 assert.match(say('i said news not trend'),/kept both/);
 assert.match(say('i said news not price'),/Updated.*news for gold.*market locked/);
});
test('contrast only the rejected field and expire unresolved choices',()=>{
 const {say,advance}=fixture();
 assert.match(say('i said silver not gold?'),/would give trend for silver.*Draft • trend for gold/);
 assert.match(say('i said silver not gold'),/Updated.*trend for silver/);
 assert.match(say('price rather than news'),/could not match/);
 say('price or news');
 advance(300000);
 assert.match(say('first'),/expired/);
});
