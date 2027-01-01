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
test('recalculate from numbered pairs without replaying the original wording or bridging gaps',()=>{
 const {ask,pair,check}=fixture();
 pair();pair();check('xau','price');check('xag','levels');
 assert.match(ask('what do I usually check after gold price?').text,/silver trend 2 of 3/);
 assert.match(ask('does one pair drive that?').text,/pairs 1, 2/);
 assert.match(ask('what if we ignore the first pair').text,/a tie.*unchanged/);
 assert.match(ask('preview that suggested reading').text,/trend on silver/);
 assert.match(ask('exclude supporting pair number one').text,/a tie/);
 const proof=ask('show supporting pairs').text;
 assert.match(proof,/Pair 1 \(ignored\).*Pair 3.*Counted 2/s);
 assert.doesNotMatch(proof,/private phrase/);
 assert.match(ask('restore pair one').text,/silver trend 2 of 3/);
 assert.match(ask('ignore the latest pair').text,/silver trend 2 of 2/);
 assert.match(ask('use all supporting pairs').text,/silver trend 2 of 3/);
});
test('correct a single field or direction and reset the scope of pair exclusions',()=>{
 const {ask,pair}=fixture();pair();pair();pair();
 ask('what do I usually check after gold price?');
 assert.match(ask('how stable is that suggestion?').text,/still leaves silver trend ahead/);
 ask('ignore pair 1');
 assert.match(ask('I meant before silver trend').text,/Before silver trend.*gold price 3 of 3/);
 assert.match(ask('what about after gold').text,/After gold trend/);
 assert.match(ask('I meant after price').text,/After gold price.*silver trend 3 of 3/);
});
test('invalid target, trial and expiry preserve the underlying history',()=>{
 const {ask,pair,advance}=fixture();pair();pair();
 ask('what do I usually check after gold price?');
 assert.match(ask('ignore pair eleven').text,/1 to 2/);
 assert.match(ask('ignore pair 2?').text,/Preview only.*one example/);
 assert.match(ask('show supporting pairs').text,/Counted 2/);
 advance(300000);
 assert.match(ask('ignore pair 1').text,/expired/);
});
