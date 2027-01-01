import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(){
  let time=5000;
  const talk=S.create({desk,now:()=>time});
  talk.hear();
  talk.did('gold trend private detail','read',{market:'xau',intent:'trend'});
  return {talk,ask(q){talk.hear();return talk.rewrite(q);},advance(ms){time+=ms;}};
}
test('a negative response narrows without requesting data and allows reconsideration',()=>{
  const {ask}=fixture();
  ask('wrong market');ask('silver or gold');
  const p=ask('not the first one');
  assert.equal(p.ask,undefined);
  assert.match(p.text,/leaves option 2.*Proposed reading • trend for gold/s);
  assert.match(ask('yes').text,/check that reading/);
  assert.match(ask('back to the choices').text,/Which market/);
  assert.match(ask('check that reading').text,/need one choice/);
  ask('not gold');
  assert.equal(ask('check that reading').ask,'trend on silver');
});
test('build a proposed reading from a qualifier or two named fields and explain its source',()=>{
  const {ask}=fixture();
  ask('I meant price for silver or gold levels');
  assert.match(ask('the first one, but news').text,/Proposed reading • news for silver/);
  assert.match(ask('what did you keep').text,/Kept the market from option 1/);
  assert.match(ask('second with trend?').text,/would be trend for gold.*Proposed reading • news for silver/s);
  assert.match(ask('topic from option two and market from option one').text,/Proposed reading • levels for silver/);
  assert.doesNotMatch(ask('why that reading').text,/private detail/);
  assert.equal(ask('refresh that reading').ask,'levels for silver');
});
test('further alternatives retain the corrected field and are reversible until a new branch',()=>{
  const {ask}=fixture();
  ask('both wrong');ask('silver');ask('price or news');
  assert.match(ask('levels or trend').text,/levels for silver.*trend for silver/s);
  assert.match(ask('what changed').text,/price for silver → levels for silver/);
  assert.match(ask('undo change').text,/news for silver/);
  assert.match(ask('redo correction').text,/trend for silver/);
  ask('undo change');ask('change first to headlines');
  assert.match(ask('redo change').text,/No later option edit/);
  assert.equal(ask('first').ask,'silver headlines');
});
test('no silent inheritance of rejected fields and no expiry extension during proposals',()=>{
  const {ask,advance}=fixture();
  ask('I meant price for silver or gold levels');
  assert.match(ask('news or trend').text,/Give two distinct readings/);
  assert.match(ask('first but price then buy').text,/Give one replacement/);
  advance(299999);
  ask('first with news');
  advance(1);
  assert.match(ask('check that reading').text,/expired/);
});
