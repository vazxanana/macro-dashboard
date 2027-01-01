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
test('combine prior interpretations atomically and keep hypothetical edits out of history',()=>{
 const {say,ask}=fixture();
 say('silver');say('news');say('gold');
 assert.match(say('compare draft one with the current draft'),/topic from trend to news/);
 assert.match(say('preview the market from draft two and the topic from draft one'),/would give trend for silver.*Draft • news for gold/);
 assert.match(say('use the market from draft two and the topic from draft one'),/Updated.*trend for silver/);
 assert.match(say('what would undo change?'),/market from silver to gold.*topic from trend to news/);
 assert.match(say('undo'),/news for gold/);
 assert.match(say('what would redo do?'),/market from gold to silver.*topic from news to trend/);
 say('redo');
 assert.equal(ask('check that reading').ask,'trend on silver');
});
test('undo only one changed field across intervening topic and lock edits',()=>{
 const {say}=fixture();
 say('silver');say('news');say('lock topic');
 assert.match(say('show market history'),/draft 1 • gold, draft 2 • silver/);
 assert.match(say('show topic changes'),/draft 1 • trend, draft 3 • news/);
 assert.match(say('which drafts used silver'),/draft 2, draft 3, current/);
 assert.match(say('undo just the last market change'),/news for gold • topic locked/);
 assert.match(say('use previous topic'),/Unlock the topic/);
 assert.match(say('restore draft 1'),/Unlock the topic/);
 assert.match(say('compare previous draft with current draft'),/market from silver to gold/);
 say('unlock topic');
 assert.match(say('go back to the previous topic'),/trend for gold/);
});
test('invalid sources, lock conflicts and missing fields preserve the entire draft',()=>{
 const {say,advance}=fixture();
 say('silver');say('news');
 assert.match(say('take market from draft one and topic from draft six'),/isn’t available.*news for silver/);
 assert.match(say('combine market from draft one with market from draft two'),/Choose one market.*news for silver/);
 say('lock topic');
 assert.match(say('take market from original and topic from original'),/Unlock the topic.*news for silver/);
 say('change the market');
 assert.match(say('use topic from current'),/still need the market/);
 advance(300000);
 assert.match(say('use market from original'),/expired/);
});
test('draft comparisons show lock changes and questions leave redo intact',()=>{
 const {say}=fixture();
 say('lock market');say('news');
 assert.match(say('compare draft one to draft two'),/lock from none to market/);
 say('undo');
 assert.match(say('use topic from next?'),/would give news for gold.*Draft • trend for gold/);
 assert.match(say('redo'),/news for gold/);
});
