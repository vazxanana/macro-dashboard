import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function fixture(){
  let now=1000;
  const talk=S.create({desk,now:()=>now});
  talk.hear();talk.did('open gold, add EMA, draw supply and add RSI','do');
  talk.outcome(false,'Some steps stopped.\nChart recovery • Completed chart steps 1, 3. Leave these out of the retry. Say “show chart recovery report” for original numbers or “show chart recovery prerequisites” for the next safe order.\nSay “preview unfinished chart steps” within two minutes to review 2 unfinished chart actions.');
  return {ask(q){talk.hear(); const reply=talk.rewrite(q,'');assert.equal(reply?.ask,undefined);return reply?.text||'';},clock(t){now=t;},talk};
}
test('repair a misheard selected number without rerunning controls or losing its place',()=>{
 const {ask}=fixture();
 ask('compare steps three, two and one');
 ask('first unconfirmed step');
 assert.match(ask('no, I meant step four'),/3, 4, 1.*Selected step 4.*Unconfirmed original numbers — 4/);
 assert.match(ask('undo step comparison'),/3, 2, 1.*Selected step 2/);
 assert.match(ask('redo step comparison'),/3, 4, 1.*Selected step 4/);
 assert.match(ask('next confirmed step'),/step 1 as completed/);
 assert.match(ask('retry them'),/haven’t repeated anything/);
});
test('edit a range as one unit, keep numeric order and reject partial invalid groups',()=>{
 const {ask}=fixture();
 ask('compare steps three and one');
 assert.match(ask('add steps four through six to the comparison'),/3, 1, 4, 5, 6/);
 assert.match(ask('remove steps four and seven from the comparison'),/outside the current comparison/);
 assert.match(ask('remove steps four and five from the comparison?'),/Preview only.*3, 1, 6.*unchanged/);
 assert.match(ask('show my selected numbers'),/3, 1, 4, 5, 6/);
 assert.match(ask('sort the step comparison'),/1, 3, 4, 5, 6/);
 assert.match(ask('replace step four with three in the comparison'),/distinct/);
 ask('undo step comparison');
 ask('keep only confirmed steps');
 assert.match(ask('redo step comparison'),/No step comparison to redo/);
 assert.match(ask('show my selected steps'),/3, 1/);
});
test('equal counts never imply that unconfirmed numbers identify unfinished actions',()=>{
 const {ask}=fixture();
 ask('compare steps one to four');
 ask('keep only unconfirmed steps');
 assert.match(ask('what does the receipt prove?'),/outside your comparison — 1, 3.*matching counts do not prove/);
 assert.match(ask('remove steps two and four from the comparison'),/Keep 1 to 20/);
 assert.match(ask('I meant step six, not step two'),/6, 4.*Selected step 6/);
 assert.match(ask('what does the receipt prove?'),/does not identify their numbers/);
});
test('archived lookups do not replace a selection or restart recovery',()=>{
 const {ask,clock}=fixture();
 ask('compare steps 1 and 2');
 clock(121000);
 assert.match(ask('add step 3 to my comparison'),/expired/);
 assert.match(ask('compare steps 3 and 4'),/expired/);
 clock(1001);
 assert.match(ask('show my selected steps'),/1, 2.*expired/);
 assert.doesNotMatch(ask('what does the receipt prove?'),/show chart recovery report/);
});
