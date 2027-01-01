import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function fixture(){
 let at=1000;
 const t=talk.create({desk,now:()=>at});
 const read=(market,intent)=>{t.hear();t.did((market==='xau'?'gold':'silver')+' '+intent+' private wording','read',{market,intent});at+=100;};
 read('xau','trend');read('xau','trend');read('xag','news');read('xag','levels');read('xau','levels');
 const ask=q=>{t.hear();return t.rewrite(q);};
 const say=q=>{const r=ask(q);assert.ok(r?.text&&!r.ask,q);assert.doesNotMatch(r.text,/private wording/);return r.text;};
 return {ask,say,expire:()=>at+=300000};
}
test('select a switch by destination and combine fields without replaying the request',()=>{
 const {say,ask}=fixture();
 assert.match(say('what were we discussing before we switched to silver?'),/Before • trend for gold/);
 assert.match(say('the old market with the new topic'),/Combined • news for gold/);
 assert.match(say('other way around'),/Combined • trend for silver/);
 assert.match(say('check that reading?'),/trend for silver/);
 assert.equal(ask('check that reading').ask,'trend on silver');
});
test('separate topic and market changes, skip repeats and keep selection at the boundary',()=>{
 const {say}=fixture();
 assert.match(say('show our market changes in our readings'),/Switch 2 of 2.*Same topic, new market/);
 assert.match(say('previous switch'),/Both market and topic changed/);
 assert.match(say('previous switch'),/No further switch.*Switch 1 of 2/);
 assert.match(say('the one before that'),/Before • trend for gold/);
 assert.match(say('what were we checking after we changed topics'),/After • levels for silver/);
 assert.match(say('what stayed the same'),/Same market, new topic/);
});
test('disable a stale reference and never turn a mixed command into a reading',()=>{
 const {say,expire,ask}=fixture();
 say('what did we check before we changed markets');
 expire();
 assert.match(say('check that reading'),/lost the reading context|expired/);
 const b=fixture();
 b.say('what did we check before we changed markets');
 assert.equal(b.ask('check that reading and approve drawing')?.ask,undefined);
});
