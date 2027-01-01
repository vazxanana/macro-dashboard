import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function fixture(){
 let clock=1000;
 const t=talk.create({desk,now:()=>clock,store:{setItem(){assert.fail('no persistence');}}});
 const ask=q=>{t.hear();return t.rewrite(q);};
 const check=(market,intent)=>{t.hear();t.did(desk.called(market)+' private phrase','read',{market,intent});clock+=1000;};
 const pair=()=>{check('xau','price');check('xag','trend');};
 return {t,ask,check,pair,advance:n=>clock+=n};
}
test('show the adjacent checks in either direction without disclosing wording',()=>{
 const {ask,pair,check}=fixture();pair();pair();check('xau','price');
 assert.match(ask('what do I usually check next?').text,/silver trend 2 of 2/);
 const proof=ask('show supporting pairs').text;
 assert.match(proof,/gold price .*→ silver trend .*Counted 2/s);
 assert.doesNotMatch(proof,/private phrase/);
 assert.match(ask('and before that?').text,/Before gold price.*silver trend 2 of 2/);
});
test('only explicit requests run a reading and acceptance cannot reinforce the pattern',()=>{
 const {ask,pair,check,t}=fixture();pair();pair();
 ask('what do I usually check after gold price?');
 assert.match(ask('check that suggested reading?').text,/No reading requested/);
 const result=ask('run the suggested reading');
 assert.equal(result.ask,'trend on silver');
 t.did(result.ask,'read',{market:'xag',intent:'trend'});
 check('xau','price');
 assert.match(ask('what do I usually check before gold price?').text,/only one example/);
 assert.match(ask('which requests did you count?').text,/Excluded 1/);
});
test('no prediction from ties, interrupted turns or expired requests',()=>{
 const {ask,pair,check,t,advance}=fixture();pair();check('xau','price');check('xag','levels');
 check('xau','price');t.hear();check('xag','trend');
 assert.match(ask('what do we normally check after gold price?').text,/a tie/);
 assert.match(ask('preview the suggested reading').text,/no clear repeated choice/);
 advance(300000);
 assert.match(ask('show supporting pairs').text,/expired/);
});
