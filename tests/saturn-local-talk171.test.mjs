import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function fixture(){
 let at=1000;
 const t=talk.create({desk,now:()=>at,store:{setItem(){assert.fail('no persistence');}}});
 for(const [market,intent] of [['xau','price'],['xag','price'],['bco','trend'],['xau','trend'],['xag','levels']]){
  t.hear();t.did(desk.called(market)+' private phrase','read',{market,intent});at+=1000;
 }
 const ask=q=>{t.hear();return t.rewrite(q);};
 const say=(q,re)=>{
  const answer=ask(q);
  assert.ok(answer?.text&&!answer.ask,q);
  assert.doesNotMatch(answer.text,/private phrase/i);
  assert.match(answer.text,re,q);
 };
 say('compare our checks for gold and silver',/Both • price/);
 return {say,ask,advance:n=>at+=n};
}

test('revise one side and keep only the relevant evidence',()=>{
 const {say,ask}=fixture();
 say('what if we replace silver with brent?',/Preview only.*Both • trend/);
 say('what was in common?',/both markets • price/);
 say('actually, I meant brent instead of silver',/gold vs brent.*Both • trend/);
 say('show the supporting checks',/gold price.*brent trend.*gold trend/);
 say('reverse the market order',/brent vs gold/);
 say('what is missing for the first market?',/brent • price/);
 assert.equal(ask('check the missing one').ask,'brent price');
});

test('per-market windows, reversal, undo, redo and reset share one comparison',()=>{
 const {say}=fixture();
 say('use only the last one check per market',/Both • none.*gold • trend.*silver • levels/);
 say('which readings did you use?',/gold trend.*silver levels/);
 say('replace the first market with brent',/brent vs silver/);
 say('undo that reading comparison edit',/gold vs silver.*Both • none/);
 say('redo the reading comparison change',/brent vs silver/);
 say('restore the original reading comparison',/gold vs silver.*Both • price/);
 say('use the last 15 checks per market',/1 to 12/);
 say('replace gold with silver',/different markets/);
 say('replace gold with brent and open a trade',/Nothing changed/);
 say('which topics overlapped?',/both markets • price/);
});

test('narrowing cannot revive expired history or redo an abandoned branch',()=>{
 const {say,advance}=fixture();
 say('use the last 1 reading per market',/Both • none/);
 say('undo reading comparison',/Both • price/);
 say('flip the comparison order',/silver vs gold/);
 say('redo reading comparison',/no reading comparison edit/);
 say('use the last 1 reading per market',/Both • none/);
 advance(295000);
 say('undo reading comparison',/earlier checks have expired/);
 say('show comparison evidence',/gold trend.*silver levels/);
});
